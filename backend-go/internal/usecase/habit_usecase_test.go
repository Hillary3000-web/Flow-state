package usecase

import (
	"context"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

func TestCreateHabit_Success(t *testing.T) {
	mockHabitRepo := new(MockHabitRepository)
	mockTaskRepo := new(MockTaskRepository)
	usecase := NewHabitUsecase(mockHabitRepo, mockTaskRepo)
	ctx := context.Background()

	userID := uuid.New()
	mockTaskRepo.On("Create", ctx, mock.MatchedBy(func(task *domain.Task) bool {
		return task.UserID == userID && task.Title == "Morning Jog" && task.IsRecurring == true
	})).Run(func(args mock.Arguments) {
		task := args.Get(1).(*domain.Task)
		task.ID = uuid.New()
	}).Return(nil)

	res, err := usecase.CreateHabit(ctx, CreateHabitInput{
		UserID: userID,
		Title:  "Morning Jog",
	})

	assert.NoError(t, err)
	assert.NotNil(t, res)
	assert.True(t, res.IsRecurring)
	assert.Equal(t, "Morning Jog", res.Title)
	assert.Equal(t, "daily", res.RecurrenceRule)
	mockTaskRepo.AssertExpectations(t)
}

func TestCreateHabit_InvalidInput(t *testing.T) {
	mockHabitRepo := new(MockHabitRepository)
	mockTaskRepo := new(MockTaskRepository)
	usecase := NewHabitUsecase(mockHabitRepo, mockTaskRepo)
	ctx := context.Background()

	res, err := usecase.CreateHabit(ctx, CreateHabitInput{
		UserID: uuid.New(),
		Title:  "",
	})

	assert.ErrorIs(t, err, domain.ErrInvalidInput)
	assert.Nil(t, res)
}

func TestCheckinHabit_TaskNotFound(t *testing.T) {
	mockHabitRepo := new(MockHabitRepository)
	mockTaskRepo := new(MockTaskRepository)
	usecase := NewHabitUsecase(mockHabitRepo, mockTaskRepo)
	ctx := context.Background()

	userID := uuid.New()
	taskID := uuid.New()
	mockTaskRepo.On("GetByID", ctx, taskID, userID).Return(nil, domain.ErrNotFound)

	streak, err := usecase.CheckinHabit(ctx, userID, taskID, time.Now())

	assert.ErrorIs(t, err, domain.ErrHabitNotFound)
	assert.Nil(t, streak)
	mockTaskRepo.AssertExpectations(t)
}

func TestCheckinHabit_TaskNotRecurring(t *testing.T) {
	mockHabitRepo := new(MockHabitRepository)
	mockTaskRepo := new(MockTaskRepository)
	usecase := NewHabitUsecase(mockHabitRepo, mockTaskRepo)
	ctx := context.Background()

	userID := uuid.New()
	taskID := uuid.New()
	regularTask := &domain.Task{
		ID:          taskID,
		UserID:      userID,
		Title:       "One-off Task",
		IsRecurring: false,
	}

	mockTaskRepo.On("GetByID", ctx, taskID, userID).Return(regularTask, nil)

	streak, err := usecase.CheckinHabit(ctx, userID, taskID, time.Now())

	assert.ErrorIs(t, err, domain.ErrHabitNotFound)
	assert.Nil(t, streak)
	mockTaskRepo.AssertExpectations(t)
}

func habitFixture(userID uuid.UUID) *domain.Task {
	return &domain.Task{ID: uuid.New(), UserID: userID, Title: "Read", IsRecurring: true}
}

func TestCheckinHabit_ChecksTodayAndExtendsStreak(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()
	habit := habitFixture(userID)
	today := domain.Today(ctx)

	taskRepo.On("GetByID", ctx, habit.ID, userID).Return(habit, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(map[uuid.UUID][]time.Time{
		habit.ID: {today.AddDate(0, 0, -2), today.AddDate(0, 0, -1)},
	}, nil)
	habitRepo.On("UpsertStreak", ctx, mock.MatchedBy(func(s *domain.HabitStreak) bool {
		return s.StreakDate.Equal(today) && s.CompletedToday && s.CurrentStreak == 3 && s.LongestStreak == 3
	})).Return(nil)

	res, err := uc.CheckinHabit(ctx, userID, habit.ID, time.Time{})

	assert.NoError(t, err)
	assert.True(t, res.CompletedToday)
	assert.Equal(t, 3, res.CurrentStreak)
	habitRepo.AssertExpectations(t)
}

func TestCheckinHabit_UncheckRecomputesLongestStreak(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()
	habit := habitFixture(userID)
	today := domain.Today(ctx)

	taskRepo.On("GetByID", ctx, habit.ID, userID).Return(habit, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(map[uuid.UUID][]time.Time{
		habit.ID: {today.AddDate(0, 0, -2), today.AddDate(0, 0, -1), today},
	}, nil)
	habitRepo.On("UpsertStreak", ctx, mock.Anything).Return(nil)

	res, err := uc.CheckinHabit(ctx, userID, habit.ID, time.Time{})

	assert.NoError(t, err)
	assert.False(t, res.CompletedToday)
	assert.Equal(t, 2, res.CurrentStreak, "yesterday's run is still alive")
	assert.Equal(t, 2, res.LongestStreak, "unchecking must not leave the inflated longest streak")
}

func TestCheckinHabit_RejectsFutureDates(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()
	habit := habitFixture(userID)
	taskRepo.On("GetByID", ctx, habit.ID, userID).Return(habit, nil)

	_, err := uc.CheckinHabit(ctx, userID, habit.ID, domain.Today(ctx).AddDate(0, 0, 2))

	assert.ErrorIs(t, err, domain.ErrInvalidInput)
	habitRepo.AssertNotCalled(t, "UpsertStreak", mock.Anything, mock.Anything)
}

func TestCheckinHabit_UsesCallerTimezone(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	loc := time.FixedZone("UTC+14", 14*60*60)
	ctx := domain.WithLocation(context.Background(), loc)
	userID := uuid.New()
	habit := habitFixture(userID)
	localToday := domain.DateOf(time.Now().In(loc))

	taskRepo.On("GetByID", ctx, habit.ID, userID).Return(habit, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(map[uuid.UUID][]time.Time{}, nil)
	habitRepo.On("UpsertStreak", ctx, mock.MatchedBy(func(s *domain.HabitStreak) bool {
		return s.StreakDate.Equal(localToday)
	})).Return(nil)

	_, err := uc.CheckinHabit(ctx, userID, habit.ID, time.Time{})
	assert.NoError(t, err)
	habitRepo.AssertExpectations(t)
}

func TestListHabits_ComputesStreaksAndLastSevenDays(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()
	habit := habitFixture(userID)
	today := domain.Today(ctx)

	taskRepo.On("ListRecurring", ctx, userID).Return([]*domain.Task{habit}, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(map[uuid.UUID][]time.Time{
		habit.ID: {today.AddDate(0, 0, -9), today.AddDate(0, 0, -8), today.AddDate(0, 0, -7), today.AddDate(0, 0, -1), today},
	}, nil)

	habits, err := uc.ListHabits(ctx, userID)

	assert.NoError(t, err)
	assert.True(t, habits[0].CheckedToday)
	assert.Equal(t, 2, habits[0].CurrentStreak)
	assert.Equal(t, 3, habits[0].LongestStreak)
	assert.Equal(t, []bool{false, false, false, false, false, true, true}, habits[0].CompletedDays7D)
	habitRepo.AssertNumberOfCalls(t, "CompletedDates", 1) // one query for all habits, not one per habit
}

func TestListHabits_PropagatesRepositoryErrors(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()

	taskRepo.On("ListRecurring", ctx, userID).Return([]*domain.Task{habitFixture(userID)}, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(nil, domain.ErrInternal)

	_, err := uc.ListHabits(ctx, userID)
	assert.ErrorIs(t, err, domain.ErrInternal)
}

func TestGetHabitProgress_ThirtyDayWindowIncludesToday(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID := uuid.New()
	habit := habitFixture(userID)
	today := domain.Today(ctx)

	var dates []time.Time
	for i := 30; i >= 0; i-- { // 31 days: today-30 .. today
		dates = append(dates, today.AddDate(0, 0, -i))
	}
	taskRepo.On("ListRecurring", ctx, userID).Return([]*domain.Task{habit}, nil)
	habitRepo.On("CompletedDates", ctx, userID).Return(map[uuid.UUID][]time.Time{habit.ID: dates}, nil)

	progress, err := uc.GetHabitProgress(ctx, userID)

	assert.NoError(t, err)
	assert.Equal(t, 30, progress[0].CompletedDays, "today-30 is outside the 30-day window")
	assert.Equal(t, 30, progress[0].TotalDays)
	assert.Equal(t, 100.0, progress[0].CompletionRate)
	assert.Equal(t, 31, progress[0].CurrentStreak)
}

func TestDeleteHabit_RejectsOneOffTasks(t *testing.T) {
	habitRepo, taskRepo := new(MockHabitRepository), new(MockTaskRepository)
	uc := NewHabitUsecase(habitRepo, taskRepo)
	ctx := context.Background()
	userID, taskID := uuid.New(), uuid.New()
	taskRepo.On("GetByID", ctx, taskID, userID).Return(&domain.Task{ID: taskID, IsRecurring: false}, nil)

	err := uc.DeleteHabit(ctx, userID, taskID)

	assert.ErrorIs(t, err, domain.ErrHabitNotFound)
	taskRepo.AssertNotCalled(t, "Delete", mock.Anything, mock.Anything, mock.Anything)
}

func TestDailyCheckin_Validation(t *testing.T) {
	mockHabitRepo := new(MockHabitRepository)
	mockTaskRepo := new(MockTaskRepository)
	usecase := NewHabitUsecase(mockHabitRepo, mockTaskRepo)
	ctx := context.Background()

	userID := uuid.New()

	// Invalid energy level > 5
	res, err := usecase.CreateDailyCheckin(ctx, userID, time.Now(), 6, "Feeling high energy", 5, 4)
	assert.ErrorIs(t, err, domain.ErrInvalidInput)
	assert.Nil(t, res)

	// Invalid energy level < 1
	res, err = usecase.CreateDailyCheckin(ctx, userID, time.Now(), 0, "No energy", 5, 0)
	assert.ErrorIs(t, err, domain.ErrInvalidInput)
	assert.Nil(t, res)

	// Valid energy level = 4
	mockHabitRepo.On("CreateDailyCheckin", ctx, mock.MatchedBy(func(d *domain.DailyCheckin) bool {
		return d.EnergyLevel == 4 && d.Reflection == "Great day"
	})).Return(nil)

	res, err = usecase.CreateDailyCheckin(ctx, userID, time.Now(), 4, "Great day", 5, 5)
	assert.NoError(t, err)
	assert.NotNil(t, res)
	assert.Equal(t, 4, res.EnergyLevel)
	mockHabitRepo.AssertExpectations(t)
}
