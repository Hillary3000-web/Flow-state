package controller

import (
	"encoding/json"
	"strings"
	"time"

	"github.com/flowstate/backend/internal/domain"
)

// optionalString distinguishes a JSON field that is absent from one that is
// explicitly null, which PATCH handlers need in order to clear a value.
type optionalString struct {
	Set   bool    // the key was present in the request body
	Value *string // nil when the value was null
}

func (o *optionalString) UnmarshalJSON(data []byte) error {
	o.Set = true
	if string(data) == "null" {
		o.Value = nil
		return nil
	}
	return json.Unmarshal(data, &o.Value)
}

var timeLayouts = []string{
	time.RFC3339,
	"2006-01-02T15:04:05",
	"2006-01-02T15:04",
	"2006-01-02",
}

// parseTime parses an ISO-8601 date or timestamp. Timestamps without an offset are treated as UTC.
func parseTime(s string) (time.Time, error) {
	val := strings.TrimSpace(s)
	for _, layout := range timeLayouts {
		if t, err := time.Parse(layout, val); err == nil {
			return t, nil
		}
	}
	return time.Time{}, domain.ErrInvalidInput
}

// parseOptionalTime returns nil for a missing or blank value, and an error for a malformed one.
func parseOptionalTime(s *string) (*time.Time, error) {
	if s == nil || strings.TrimSpace(*s) == "" {
		return nil, nil
	}
	t, err := parseTime(*s)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

// parseDate parses a calendar date (YYYY-MM-DD).
func parseDate(s string) (time.Time, error) {
	t, err := time.Parse("2006-01-02", strings.TrimSpace(s))
	if err != nil {
		return time.Time{}, domain.ErrInvalidInput
	}
	return t, nil
}
