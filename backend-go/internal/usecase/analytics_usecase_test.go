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

// stubFocusRepository implements domain.FocusRepository; only MinutesPerDay is exercised here.
type stubFocusRepository struct {
	domain.FocusRepository
	minutes map[string]int
	err     error
	since   time.Time
}

func (s *stubFocusRepository) MinutesPerDay(_ context.Context, _ uuid.UUID, since time.Time) (map[string]int, error) {
	s.since = since
	return s.minutes, s.err
}

func TestGetTrends_FillsEveryDayFromPerDayTotals(t *testing.T) {
	userID := uuid.New()
	today := time.Now().UTC().Format("2006-01-02")
	twoDaysAgo := time.Now().UTC().AddDate(0, 0, -2).Format("2006-01-02")

	tasks := new(MockTaskRepository)
	tasks.On("CompletedPerDay", mock.Anything, userID, mock.Anything).
		Return(map[string]int{today: 3, twoDaysAgo: 1}, nil)
	focus := &stubFocusRepository{minutes: map[string]int{today: 50}}

	trends, err := NewAnalyticsUsecase(tasks, focus).GetTrends(context.Background(), userID, 7)
	require.NoError(t, err)
	require.Len(t, trends, 7)

	last := trends[6]
	assert.Equal(t, today, last.Date, "the window ends today")
	assert.Equal(t, 3, last.Completed)
	assert.Equal(t, 50, last.FocusMinutes)

	assert.Equal(t, twoDaysAgo, trends[4].Date)
	assert.Equal(t, 1, trends[4].Completed)
	assert.Equal(t, 0, trends[4].FocusMinutes, "days without sessions are zero, not cumulative")

	assert.Equal(t, trends[0].Date, focus.since.Format("2006-01-02"), "queries start at the first day shown")
}

func TestGetTrends_ClampsWindow(t *testing.T) {
	tasks := new(MockTaskRepository)
	tasks.On("CompletedPerDay", mock.Anything, mock.Anything, mock.Anything).Return(map[string]int{}, nil)
	focus := &stubFocusRepository{minutes: map[string]int{}}
	uc := NewAnalyticsUsecase(tasks, focus)

	trends, err := uc.GetTrends(context.Background(), uuid.New(), 10_000)
	require.NoError(t, err)
	assert.Len(t, trends, MaxTrendDays)

	trends, err = uc.GetTrends(context.Background(), uuid.New(), 0)
	require.NoError(t, err)
	assert.Len(t, trends, 14, "non-positive values fall back to the default window")
}

func TestGetTrends_PropagatesRepositoryErrors(t *testing.T) {
	tasks := new(MockTaskRepository)
	tasks.On("CompletedPerDay", mock.Anything, mock.Anything, mock.Anything).Return(map[string]int{}, nil)
	focus := &stubFocusRepository{err: errors.New("db down")}

	_, err := NewAnalyticsUsecase(tasks, focus).GetTrends(context.Background(), uuid.New(), 7)
	assert.Error(t, err)
}

func TestGetOverview_UsesTaskCounts(t *testing.T) {
	ctx := context.Background()
	userID := uuid.New()
	tasks := new(MockTaskRepository)
	tasks.On("Counts", ctx, userID, domain.Today(ctx)).
		Return(domain.TaskCounts{Total: 250, Completed: 180, InProgress: 5, Overdue: 3}, nil)
	focus := &statsFocusRepository{minutesSince: func(time.Time) int64 { return 45 }}

	overview, err := NewAnalyticsUsecase(tasks, focus).GetOverview(ctx, userID)
	require.NoError(t, err)
	assert.Equal(t, 250, overview.TotalTasks, "counts are not capped at a page of tasks")
	assert.Equal(t, 180, overview.CompletedTasks)
	assert.Equal(t, 5, overview.InProgressTasks)
	assert.Equal(t, 3, overview.OverdueTasks)
	assert.Equal(t, int64(45), overview.TodayFocusMinutes)
}

func TestGetOverview_PropagatesErrors(t *testing.T) {
	ctx := context.Background()
	userID := uuid.New()

	tasks := new(MockTaskRepository)
	tasks.On("Counts", ctx, userID, mock.Anything).Return(domain.TaskCounts{}, domain.ErrInternal)
	_, err := NewAnalyticsUsecase(tasks, &statsFocusRepository{}).GetOverview(ctx, userID)
	assert.ErrorIs(t, err, domain.ErrInternal)

	tasks = new(MockTaskRepository)
	tasks.On("Counts", ctx, userID, mock.Anything).Return(domain.TaskCounts{}, nil)
	_, err = NewAnalyticsUsecase(tasks, &statsFocusRepository{statsErr: domain.ErrInternal}).GetOverview(ctx, userID)
	assert.ErrorIs(t, err, domain.ErrInternal)
}
