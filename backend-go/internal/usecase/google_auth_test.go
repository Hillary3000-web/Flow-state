package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

type fakeVerifier struct {
	identity *GoogleIdentity
	err      error
}

func (f fakeVerifier) Verify(context.Context, string) (*GoogleIdentity, error) {
	return f.identity, f.err
}

func googleUsecase(repo *MockUserRepository, id *GoogleIdentity, err error) (AuthUsecase, *JWTManager) {
	jwtMgr := NewJWTManager("test-secret-key-123456789012345678", time.Minute, time.Hour)
	return NewAuthUsecase(repo, jwtMgr, WithGoogleVerifier(fakeVerifier{identity: id, err: err})), jwtMgr
}

var ada = &GoogleIdentity{Subject: "google-123", Email: "Ada@Example.com", EmailVerified: true, Name: "Ada Lovelace"}

func TestGoogleLogin_NotConfigured(t *testing.T) {
	uc := NewAuthUsecase(new(MockUserRepository), NewJWTManager("test-secret-key-123456789012345678", time.Minute, time.Hour))
	_, err := uc.GoogleLogin(context.Background(), "token")
	assert.ErrorIs(t, err, domain.ErrGoogleNotConfigured)
}

func TestGoogleLogin_RejectsInvalidToken(t *testing.T) {
	uc, _ := googleUsecase(new(MockUserRepository), nil, errors.New("bad signature"))
	_, err := uc.GoogleLogin(context.Background(), "token")
	assert.ErrorIs(t, err, domain.ErrGoogleTokenInvalid)
}

func TestGoogleLogin_RejectsUnverifiedEmail(t *testing.T) {
	repo := new(MockUserRepository)
	unverified := *ada
	unverified.EmailVerified = false
	uc, _ := googleUsecase(repo, &unverified, nil)

	_, err := uc.GoogleLogin(context.Background(), "token")
	assert.ErrorIs(t, err, domain.ErrGoogleEmailUnverified)
	repo.AssertNotCalled(t, "GetByEmail", mock.Anything, mock.Anything)
}

func TestGoogleLogin_ReturningUserMatchedByGoogleID(t *testing.T) {
	ctx := context.Background()
	repo := new(MockUserRepository)
	existing := &domain.User{ID: uuid.New(), Email: "old@example.com", GoogleSub: "google-123"}
	repo.On("GetByGoogleSub", ctx, "google-123").Return(existing, nil)
	uc, jwtMgr := googleUsecase(repo, ada, nil)

	res, err := uc.GoogleLogin(ctx, "token")
	require.NoError(t, err)
	assert.Equal(t, existing.ID, res.User.ID, "matched on Google ID even though the email changed")
	claims, err := jwtMgr.ValidateAccessToken(res.Tokens.AccessToken)
	require.NoError(t, err)
	assert.Equal(t, existing.ID, claims.UserID)
	repo.AssertNotCalled(t, "Create", mock.Anything, mock.Anything)
}

func TestGoogleLogin_LinksExistingEmailAccount(t *testing.T) {
	ctx := context.Background()
	repo := new(MockUserRepository)
	existing := &domain.User{ID: uuid.New(), Email: "ada@example.com", PasswordHash: "hash"}
	linked := *existing
	linked.GoogleSub = "google-123"
	repo.On("GetByGoogleSub", ctx, "google-123").Return(nil, domain.ErrNotFound)
	repo.On("GetByEmail", ctx, "ada@example.com").Return(existing, nil)
	repo.On("LinkGoogle", ctx, existing.ID, "google-123").Return(&linked, nil)
	uc, _ := googleUsecase(repo, ada, nil)

	res, err := uc.GoogleLogin(ctx, "token")
	require.NoError(t, err)
	assert.Equal(t, existing.ID, res.User.ID, "same user for Google and email sign-in")
	repo.AssertExpectations(t)
	repo.AssertNotCalled(t, "Create", mock.Anything, mock.Anything)
}

func TestGoogleLogin_RefusesEmailLinkedToAnotherGoogleAccount(t *testing.T) {
	ctx := context.Background()
	repo := new(MockUserRepository)
	repo.On("GetByGoogleSub", ctx, "google-123").Return(nil, domain.ErrNotFound)
	repo.On("GetByEmail", ctx, "ada@example.com").Return(&domain.User{ID: uuid.New(), GoogleSub: "google-999"}, nil)
	uc, _ := googleUsecase(repo, ada, nil)

	_, err := uc.GoogleLogin(ctx, "token")
	assert.ErrorIs(t, err, domain.ErrGoogleAccountMismatch)
	repo.AssertNotCalled(t, "LinkGoogle", mock.Anything, mock.Anything, mock.Anything)
}

func TestGoogleLogin_CreatesPasswordlessUser(t *testing.T) {
	ctx := context.Background()
	repo := new(MockUserRepository)
	repo.On("GetByGoogleSub", ctx, "google-123").Return(nil, domain.ErrNotFound)
	repo.On("GetByEmail", ctx, "ada@example.com").Return(nil, domain.ErrNotFound)
	// The first username is taken; the retry gets a numeric suffix.
	repo.On("Create", ctx, mock.MatchedBy(func(u *domain.User) bool { return u.Username == "ada" })).
		Return(domain.ErrConflict).Once()
	repo.On("Create", ctx, mock.MatchedBy(func(u *domain.User) bool {
		return len(u.Username) == len("ada")+4 && u.PasswordHash == "" &&
			u.Provider == domain.ProviderGoogle && u.GoogleSub == "google-123" &&
			u.Email == "ada@example.com" && u.FullName == "Ada Lovelace"
	})).Run(func(args mock.Arguments) {
		args.Get(1).(*domain.User).ID = uuid.New()
	}).Return(nil).Once()
	uc, _ := googleUsecase(repo, ada, nil)

	res, err := uc.GoogleLogin(ctx, "token")
	require.NoError(t, err)
	assert.Equal(t, domain.ProviderGoogle, res.User.Provider)
	assert.NotEmpty(t, res.Tokens.RefreshToken)
	repo.AssertExpectations(t)
}

func TestPasswordlessAccount_CannotUsePasswordLogin(t *testing.T) {
	ctx := context.Background()
	repo := new(MockUserRepository)
	userID := uuid.New()
	googleOnly := &domain.User{ID: userID, Email: "ada@example.com", Provider: domain.ProviderGoogle}
	repo.On("GetByEmail", ctx, "ada@example.com").Return(googleOnly, nil)
	repo.On("GetByID", ctx, userID).Return(googleOnly, nil)
	uc, _ := googleUsecase(repo, ada, nil)

	_, err := uc.Login(ctx, LoginInput{Email: "ada@example.com", Password: "anything-at-all"})
	assert.ErrorIs(t, err, domain.ErrInvalidCredentials)

	err = uc.ChangePassword(ctx, userID, "", "NewSecret123")
	assert.ErrorIs(t, err, domain.ErrNoPassword)
}

func TestUsernameFromEmail(t *testing.T) {
	assert.Equal(t, "ada.lovelace", usernameFromEmail("Ada.Lovelace@example.com"))
	assert.Equal(t, "userjo", usernameFromEmail("jo@example.com"))
	assert.Equal(t, "user", usernameFromEmail("+++@example.com"))
	assert.Len(t, usernameFromEmail("a-really-long-local-part-that-keeps-going@example.com"), 30)
}
