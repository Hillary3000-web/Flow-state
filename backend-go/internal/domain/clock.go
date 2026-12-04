package domain

import (
	"context"
	"time"
)

type locationKey struct{}

// WithLocation returns a context carrying the caller's timezone.
func WithLocation(ctx context.Context, loc *time.Location) context.Context {
	return context.WithValue(ctx, locationKey{}, loc)
}

// LocationFrom returns the caller's timezone, or UTC when none was provided.
func LocationFrom(ctx context.Context) *time.Location {
	if loc, ok := ctx.Value(locationKey{}).(*time.Location); ok && loc != nil {
		return loc
	}
	return time.UTC
}

// Today returns the caller's current calendar date, represented as midnight UTC
// (the form DATE columns and due dates are stored in).
func Today(ctx context.Context) time.Time {
	return DateOf(time.Now().In(LocationFrom(ctx)))
}

// DateOf returns the calendar date of t (in t's own location) as midnight UTC.
func DateOf(t time.Time) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

// StartOfDay returns the instant the given calendar date begins in the caller's timezone.
func StartOfDay(ctx context.Context, date time.Time) time.Time {
	y, m, d := date.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, LocationFrom(ctx))
}
