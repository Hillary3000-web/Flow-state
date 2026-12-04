package usecase

import (
	"context"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func existingTask(userID uuid.UUID) *domain.Task {
	due := time.Date(2026, 5, 1, 0, 0, 0, 0, time.UTC)
	done := time.Date(2026, 4, 30, 12, 0, 0, 0, time.UTC)
	return &domain.Task{
		ID: uuid.New(), UserID: userID, Title: "Write report",
		Status: domain.TaskStatusDone, DueDate: &due, CompletedAt: &done,
	}
}

func TestCreateTask_DefaultsAndValidation(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	userID := uuid.New()

	_, err := uc.CreateTask(ctx, CreateTaskInput{UserID: userID, Title: "   "})
	assert.ErrorIs(t, err, domain.ErrInvalidInput)

	repo.On("Create", ctx, mock.MatchedBy(func(task *domain.Task) bool {
		return task.Title == "Plan week" && task.Priority == domain.PriorityP3 && task.Status == domain.TaskStatusTodo
	})).Return(nil)
	task, err := uc.CreateTask(ctx, CreateTaskInput{UserID: userID, Title: "  Plan week "})
	require.NoError(t, err)
	assert.Equal(t, "Plan week", task.Title)
	repo.AssertExpectations(t)
}

func TestUpdateTask_ClearsDueDate(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	task := existingTask(uuid.New())

	repo.On("GetByID", ctx, task.ID, task.UserID).Return(task, nil)
	repo.On("Update", ctx, mock.MatchedBy(func(t *domain.Task) bool { return t.DueDate == nil })).Return(nil)

	updated, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: task.ID, UserID: task.UserID, ClearDueDate: true})
	require.NoError(t, err)
	assert.Nil(t, updated.DueDate)
	repo.AssertExpectations(t)
}

func TestUpdateTask_LeavesDueDateWhenAbsent(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	task := existingTask(uuid.New())
	due := *task.DueDate
	title := "Renamed"

	repo.On("GetByID", ctx, task.ID, task.UserID).Return(task, nil)
	repo.On("Update", ctx, mock.Anything).Return(nil)

	updated, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: task.ID, UserID: task.UserID, Title: &title})
	require.NoError(t, err)
	require.NotNil(t, updated.DueDate)
	assert.True(t, updated.DueDate.Equal(due))
}

func TestUpdateTask_CompletedAtFollowsStatus(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	task := existingTask(uuid.New())
	repo.On("GetByID", ctx, task.ID, task.UserID).Return(task, nil)
	repo.On("Update", ctx, mock.Anything).Return(nil)

	todo := domain.TaskStatusTodo
	reopened, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: task.ID, UserID: task.UserID, Status: &todo})
	require.NoError(t, err)
	assert.Nil(t, reopened.CompletedAt, "reopening clears completed_at")

	done := domain.TaskStatusDone
	completed, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: task.ID, UserID: task.UserID, Status: &done})
	require.NoError(t, err)
	assert.NotNil(t, completed.CompletedAt, "completing sets completed_at")
}

func TestUpdateTask_RejectsBlankTitle(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	task := existingTask(uuid.New())
	repo.On("GetByID", ctx, task.ID, task.UserID).Return(task, nil)

	blank := "  "
	_, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: task.ID, UserID: task.UserID, Title: &blank})
	assert.ErrorIs(t, err, domain.ErrInvalidInput)
	repo.AssertNotCalled(t, "Update", mock.Anything, mock.Anything)
}

func TestUpdateTask_NotFound(t *testing.T) {
	repo := new(MockTaskRepository)
	uc := NewTaskUsecase(repo)
	ctx := context.Background()
	id, userID := uuid.New(), uuid.New()
	repo.On("GetByID", ctx, id, userID).Return(nil, domain.ErrNotFound)

	_, err := uc.UpdateTask(ctx, UpdateTaskInput{ID: id, UserID: userID})
	assert.ErrorIs(t, err, domain.ErrNotFound)
}
