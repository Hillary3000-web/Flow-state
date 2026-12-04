package domain

import "errors"

// Standard domain errors returned across layers.
var (
	ErrNotFound             = errors.New("resource not found")
	ErrConflict             = errors.New("resource already exists")
	ErrUnauthorized         = errors.New("unauthorized")
	ErrForbidden            = errors.New("forbidden")
	ErrInvalidInput         = errors.New("invalid input data")
	ErrInternal             = errors.New("internal server error")
	ErrInvalidPassword      = errors.New("invalid password")
	ErrPasswordPolicy       = errors.New("password must be 8 to 72 characters")
	ErrUserNotFound         = errors.New("user not found")
	ErrInvalidCredentials   = errors.New("invalid email or password")
	ErrUserAlreadyExists    = errors.New("user with this email or username already exists")
	ErrHabitNotFound        = errors.New("habit not found")
	ErrCheckinAlreadyExists = errors.New("checkin already completed for today")

	ErrGoogleNotConfigured   = errors.New("sign in with Google is not available")
	ErrGoogleTokenInvalid    = errors.New("Google sign-in failed, please try again")
	ErrGoogleEmailUnverified = errors.New("your Google account's email address is not verified")
	ErrGoogleAccountMismatch = errors.New("this email is already linked to a different Google account")
	ErrNoPassword            = errors.New("this account signs in with Google and has no password")
)
