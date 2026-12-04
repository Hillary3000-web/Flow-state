package usecase

import (
	"strings"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
)

func TestPasswordHashing(t *testing.T) {
	password := "SecretPassword123!"
	hash, err := HashPassword(password)
	if err != nil {
		t.Fatalf("failed to hash password: %v", err)
	}

	if err := CheckPassword(password, hash); err != nil {
		t.Fatalf("expected password to match hash: %v", err)
	}

	if err := CheckPassword("WrongPassword", hash); err == nil {
		t.Fatalf("expected password verification to fail for wrong password")
	}
}

func TestJWTManager(t *testing.T) {
	mgr := NewJWTManager("super-secret-key-1234567890123456", 15*time.Minute, 7*24*time.Hour)
	user := &domain.User{
		ID:       uuid.New(),
		Email:    "test@example.com",
		Username: "testuser",
	}

	tokens, err := mgr.GenerateTokenPair(user)
	if err != nil {
		t.Fatalf("failed to generate token pair: %v", err)
	}
	if tokens.AccessToken == "" || tokens.RefreshToken == "" {
		t.Fatalf("expected tokens to be non-empty")
	}

	claims, err := mgr.ValidateAccessToken(tokens.AccessToken)
	if err != nil {
		t.Fatalf("failed to validate access token: %v", err)
	}
	if claims.UserID != user.ID || claims.Email != user.Email {
		t.Errorf("claim mismatch: got user %v, expected %v", claims.UserID, user.ID)
	}

	// Test invalid token
	_, err = mgr.ValidateAccessToken("invalid.token.string")
	if err == nil {
		t.Fatalf("expected error for invalid token string")
	}
}

func TestJWTManager_TokenTypesAreNotInterchangeable(t *testing.T) {
	mgr := NewJWTManager("super-secret-key-1234567890123456", 15*time.Minute, 7*24*time.Hour)
	tokens, err := mgr.GenerateTokenPair(&domain.User{ID: uuid.New(), Email: "a@b.c", Username: "a"})
	if err != nil {
		t.Fatalf("failed to generate token pair: %v", err)
	}

	if _, err := mgr.ValidateAccessToken(tokens.RefreshToken); err == nil {
		t.Error("a refresh token must not be accepted as an access token")
	}
	if _, err := mgr.ValidateRefreshToken(tokens.AccessToken); err == nil {
		t.Error("an access token must not be accepted as a refresh token")
	}
	if _, err := mgr.ValidateRefreshToken(tokens.RefreshToken); err != nil {
		t.Errorf("refresh token should validate as a refresh token: %v", err)
	}
}

func TestJWTManager_RejectsTokensSignedWithAnotherKey(t *testing.T) {
	user := &domain.User{ID: uuid.New()}
	other := NewJWTManager("another-secret-key-0000000000000000", time.Minute, time.Hour)
	tokens, _ := other.GenerateTokenPair(user)

	mgr := NewJWTManager("super-secret-key-1234567890123456", time.Minute, time.Hour)
	if _, err := mgr.ValidateAccessToken(tokens.AccessToken); err == nil {
		t.Error("token signed with a different key must be rejected")
	}
}

func TestHashPassword_RejectsOverlongPasswords(t *testing.T) {
	if _, err := HashPassword(strings.Repeat("a", MaxPasswordBytes+1)); err == nil {
		t.Error("passwords over the bcrypt limit must be rejected")
	}
	if _, err := HashPassword(strings.Repeat("a", MaxPasswordBytes)); err != nil {
		t.Errorf("a password at the limit should hash: %v", err)
	}
}
