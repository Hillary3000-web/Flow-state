package usecase

import (
	"github.com/flowstate/backend/internal/domain"
	"golang.org/x/crypto/bcrypt"
)

const (
	// MinPasswordLength is the minimum number of characters for a new password.
	MinPasswordLength = 8
	// MaxPasswordBytes is bcrypt's input limit; longer passwords are rejected rather than truncated.
	MaxPasswordBytes = 72
)

// ValidateNewPassword enforces the password policy for registration and password changes.
func ValidateNewPassword(password string) error {
	if len([]rune(password)) < MinPasswordLength || len(password) > MaxPasswordBytes {
		return domain.ErrPasswordPolicy
	}
	return nil
}

// HashPassword hashes a plaintext password using bcrypt.
func HashPassword(password string) (string, error) {
	if len(password) > MaxPasswordBytes {
		return "", domain.ErrPasswordPolicy
	}
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(bytes), nil
}

// CheckPassword verifies a plaintext password against a bcrypt hash.
func CheckPassword(password, hash string) error {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
}
