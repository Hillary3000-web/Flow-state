package usecase

import (
	"errors"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

var (
	ErrInvalidToken = errors.New("invalid or expired token")
)

// TokenType distinguishes short-lived access tokens from long-lived refresh tokens.
type TokenType string

const (
	TokenTypeAccess  TokenType = "access"
	TokenTypeRefresh TokenType = "refresh"
)

// UserClaims defines JWT token payload.
type UserClaims struct {
	UserID   uuid.UUID `json:"user_id"`
	Email    string    `json:"email"`
	Username string    `json:"username"`
	Type     TokenType `json:"typ"`
	jwt.RegisteredClaims
}

// TokenPair contains generated access and refresh tokens.
// Both snake_case and short-form aliases are emitted for broad client compatibility.
type TokenPair struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	// Alias fields for frontend compatibility
	Access  string `json:"access"`
	Refresh string `json:"refresh"`
}

// JWTManager manages creation and validation of JSON Web Tokens.
type JWTManager struct {
	secretKey       []byte
	accessDuration  time.Duration
	refreshDuration time.Duration
}

// NewJWTManager creates a new JWTManager.
func NewJWTManager(secretKey string, accessDuration, refreshDuration time.Duration) *JWTManager {
	if accessDuration <= 0 {
		accessDuration = 60 * time.Minute
	}
	if refreshDuration <= 0 {
		refreshDuration = 7 * 24 * time.Hour
	}
	return &JWTManager{
		secretKey:       []byte(secretKey),
		accessDuration:  accessDuration,
		refreshDuration: refreshDuration,
	}
}

// GenerateTokenPair generates both an access token and a refresh token for a user.
func (m *JWTManager) GenerateTokenPair(user *domain.User) (*TokenPair, error) {
	now := time.Now()
	accessStr, err := m.sign(user, TokenTypeAccess, now, m.accessDuration)
	if err != nil {
		return nil, err
	}
	refreshStr, err := m.sign(user, TokenTypeRefresh, now, m.refreshDuration)
	if err != nil {
		return nil, err
	}
	return &TokenPair{
		AccessToken:  accessStr,
		RefreshToken: refreshStr,
		Access:       accessStr,
		Refresh:      refreshStr,
	}, nil
}

func (m *JWTManager) sign(user *domain.User, typ TokenType, now time.Time, ttl time.Duration) (string, error) {
	claims := &UserClaims{
		UserID:   user.ID,
		Email:    user.Email,
		Username: user.Username,
		Type:     typ,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        uuid.NewString(),
			Subject:   user.ID.String(),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.secretKey)
}

// ValidateAccessToken accepts only access tokens; refresh tokens are rejected.
func (m *JWTManager) ValidateAccessToken(tokenStr string) (*UserClaims, error) {
	return m.validate(tokenStr, TokenTypeAccess)
}

// ValidateRefreshToken accepts only refresh tokens; access tokens are rejected.
func (m *JWTManager) ValidateRefreshToken(tokenStr string) (*UserClaims, error) {
	return m.validate(tokenStr, TokenTypeRefresh)
}

func (m *JWTManager) validate(tokenStr string, want TokenType) (*UserClaims, error) {
	claims := &UserClaims{}
	token, err := jwt.ParseWithClaims(
		tokenStr,
		claims,
		func(*jwt.Token) (interface{}, error) { return m.secretKey, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithExpirationRequired(),
	)
	if err != nil || !token.Valid || claims.Type != want {
		return nil, ErrInvalidToken
	}
	return claims, nil
}
