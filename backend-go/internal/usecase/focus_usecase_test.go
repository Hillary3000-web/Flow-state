package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// statsFocusRepository implements the parts of domain.FocusRepository that stats use.
type statsFocusRepository struct {
	domain.FocusRepository
	minutesSince func(since time.Time) int64
	dates        []time.Time
	statsErr     error
	datesErr     error
	sinceSeen    []time.Time
}

func (s *statsFocusRepository) GetStats(_ context.Context, _ uuid.UUID, since time.Time) (int64, int64, error) {
	s.sinceSeen = append(s.sinceSeen, since)
	if s.statsErr != nil {
		return 0, 0, s.statsErr
	}
	mins := int64(0)
	if s.minutesSince != nil {
		mins = s.minutesSince(since)
	}
	return 1, mins, nil
}

func (s *statsFocusRepository) GetCompletedDates(context.Context, uuid.UUID) ([]time.Time, error) {
	return s.dates, s.datesErr
}

func TestFocusGetStats_StreakAndDayBoundariesInCallerTimezone(t *testing.T) {
	loc := time.FixedZone("UTC+9", 9*60*60)
	ctx := domain.WithLocation(context.Background(), loc)
	today := domain.Today(ctx)
	repo := &statsFocusRepository{
		// Returned newest first, as the query does.
		dates: []time.Time{today, today.AddDate(0, 0, -1), today.AddDate(0, 0, -2), today.AddDate(0, 0, -5)},
	}

	stats, err := NewFocusUsecase(repo).GetStats(ctx, uuid.New())
	require.NoError(t, err)
	assert.Equal(t, 3, stats.CurrentStreakDays)

	todayStart := repo.sinceSeen[0]
	assert.Equal(t, 0, todayStart.In(loc).Hour(), "today starts at local midnight")
	assert.Equal(t, today.Day(), todayStart.In(loc).Day())
	weekStart := repo.sinceSeen[1].In(loc)
	assert.Equal(t, time.Sunday, weekStart.Weekday())
	assert.False(t, weekStart.After(todayStart))
}

func TestFocusGetStats_PropagatesErrors(t *testing.T) {
	boom := errors.New("db down")

	_, err := NewFocusUsecase(&statsFocusRepository{statsErr: boom}).GetStats(context.Background(), uuid.New())
	assert.ErrorIs(t, err, boom)

	_, err = NewFocusUsecase(&statsFocusRepository{datesErr: boom}).GetStats(context.Background(), uuid.New())
	assert.ErrorIs(t, err, boom)
}
