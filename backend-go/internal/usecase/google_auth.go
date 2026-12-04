package usecase

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"regexp"
	"strings"

	"github.com/flowstate/backend/internal/domain"
	"google.golang.org/api/idtoken"
)

// GoogleIdentity is the verified content of a Google ID token.
type GoogleIdentity struct {
	Subject       string // stable Google account ID
	Email         string
	EmailVerified bool
	Name          string
}

// GoogleVerifier checks a Google ID token's signature, expiry, issuer and audience.
type GoogleVerifier interface {
	Verify(ctx context.Context, idToken string) (*GoogleIdentity, error)
}

type googleIDTokenVerifier struct {
	clientID string
}

// NewGoogleVerifier verifies ID tokens issued for the given OAuth client ID.
func NewGoogleVerifier(clientID string) GoogleVerifier {
	return &googleIDTokenVerifier{clientID: clientID}
}

func (v *googleIDTokenVerifier) Verify(ctx context.Context, token string) (*GoogleIdentity, error) {
	payload, err := idtoken.Validate(ctx, token, v.clientID)
	if err != nil {
		return nil, err
	}
	claim := func(key string) string {
		s, _ := payload.Claims[key].(string)
		return s
	}
	verified := false
	switch val := payload.Claims["email_verified"].(type) {
	case bool:
		verified = val
	case string:
		verified = val == "true"
	}
	return &GoogleIdentity{
		Subject:       payload.Subject,
		Email:         claim("email"),
		EmailVerified: verified,
		Name:          claim("name"),
	}, nil
}

const usernameAttempts = 5

var usernameUnsafe = regexp.MustCompile(`[^a-z0-9._-]+`)

func (u *authUsecase) GoogleLogin(ctx context.Context, idToken string) (*AuthResponse, error) {
	if u.google == nil {
		return nil, domain.ErrGoogleNotConfigured
	}
	if strings.TrimSpace(idToken) == "" {
		return nil, domain.ErrInvalidInput
	}

	identity, err := u.google.Verify(ctx, idToken)
	if err != nil || identity.Subject == "" {
		return nil, domain.ErrGoogleTokenInvalid
	}
	email := strings.ToLower(strings.TrimSpace(identity.Email))
	// Linking by email is only safe when Google vouches for the address.
	if email == "" || !identity.EmailVerified {
		return nil, domain.ErrGoogleEmailUnverified
	}

	user, err := u.findOrCreateGoogleUser(ctx, identity, email)
	if err != nil {
		return nil, err
	}

	tokens, err := u.jwtMgr.GenerateTokenPair(user)
	if err != nil {
		return nil, domain.ErrInternal
	}
	return &AuthResponse{User: user, Tokens: tokens}, nil
}

func (u *authUsecase) findOrCreateGoogleUser(ctx context.Context, id *GoogleIdentity, email string) (*domain.User, error) {
	// 1. Returning Google user: match on the stable account ID, even if their email changed.
	user, err := u.userRepo.GetByGoogleSub(ctx, id.Subject)
	if err == nil {
		return user, nil
	}
	if !errors.Is(err, domain.ErrNotFound) {
		return nil, err
	}

	// 2. Existing account with the same verified email: link it.
	if user, err := u.linkByEmail(ctx, email, id.Subject); !errors.Is(err, domain.ErrNotFound) {
		return user, err
	}

	// 3. New account, without a password.
	base := usernameFromEmail(email)
	for attempt := 0; attempt < usernameAttempts; attempt++ {
		username := base
		if attempt > 0 {
			username = fmt.Sprintf("%s%d", base, randomSuffix())
		}
		newUser := &domain.User{
			Email:       email,
			Username:    username,
			FullName:    truncateRunes(strings.TrimSpace(id.Name), MaxFullNameLength),
			Timezone:    "UTC", // the web app updates this to the browser's zone
			Theme:       domain.ThemeLight,
			Preferences: []byte("{}"),
			Provider:    domain.ProviderGoogle,
			GoogleSub:   id.Subject,
		}
		err := u.userRepo.Create(ctx, newUser)
		if err == nil {
			return newUser, nil
		}
		if !errors.Is(err, domain.ErrConflict) {
			return nil, err
		}
		// Conflict: either the username is taken (try another) or the same person
		// signed up concurrently (link to that account).
		if user, err := u.linkByEmail(ctx, email, id.Subject); !errors.Is(err, domain.ErrNotFound) {
			return user, err
		}
	}
	return nil, domain.ErrUserAlreadyExists
}

// linkByEmail links the Google account to an existing user with this email.
// It returns domain.ErrNotFound when no such user exists.
func (u *authUsecase) linkByEmail(ctx context.Context, email, sub string) (*domain.User, error) {
	user, err := u.userRepo.GetByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	switch user.GoogleSub {
	case sub:
		return user, nil
	case "":
		return u.userRepo.LinkGoogle(ctx, user.ID, sub)
	default:
		return nil, domain.ErrGoogleAccountMismatch
	}
}

func usernameFromEmail(email string) string {
	local, _, _ := strings.Cut(email, "@")
	name := strings.Trim(usernameUnsafe.ReplaceAllString(strings.ToLower(local), ""), "._-")
	name = truncateRunes(name, 30)
	if len(name) < 3 {
		name = "user" + name
	}
	return name
}

func randomSuffix() int64 {
	n, err := rand.Int(rand.Reader, big.NewInt(9000))
	if err != nil {
		return 1000
	}
	return n.Int64() + 1000
}

func truncateRunes(s string, max int) string {
	r := []rune(s)
	if len(r) > max {
		return string(r[:max])
	}
	return s
}
