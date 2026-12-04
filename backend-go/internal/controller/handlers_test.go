package controller

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/controller/middleware"
	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

// serve runs one request through a handler with an authenticated user.
func serve(t *testing.T, method, route, target, body string, handler gin.HandlerFunc) *httptest.ResponseRecorder {
	t.Helper()
	r := gin.New()
	r.Handle(method, route, func(c *gin.Context) {
		c.Set(middleware.ContextUserIDKey, uuid.New())
		handler(c)
	})
	var reader *bytes.Reader
	if body != "" {
		reader = bytes.NewReader([]byte(body))
	} else {
		reader = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, target, reader)
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

/* ─── Tasks ─────────────────────────────────────────── */

type stubTaskUsecase struct {
	usecase.TaskUsecase
	lastUpdate usecase.UpdateTaskInput
	lastCreate usecase.CreateTaskInput
	lastFilter domain.TaskFilter
}

func (s *stubTaskUsecase) UpdateTask(_ context.Context, in usecase.UpdateTaskInput) (*domain.Task, error) {
	s.lastUpdate = in
	return &domain.Task{ID: in.ID}, nil
}

func (s *stubTaskUsecase) CreateTask(_ context.Context, in usecase.CreateTaskInput) (*domain.Task, error) {
	s.lastCreate = in
	return &domain.Task{ID: uuid.New(), Title: in.Title}, nil
}

func (s *stubTaskUsecase) ListTasks(_ context.Context, _ uuid.UUID, f domain.TaskFilter) ([]*domain.Task, error) {
	s.lastFilter = f
	return []*domain.Task{}, nil
}

func TestTaskController_UpdateDueDate(t *testing.T) {
	id := uuid.New().String()
	cases := []struct {
		name      string
		body      string
		wantCode  int
		wantClear bool
		wantDate  bool
	}{
		{"null clears", `{"due_date": null}`, http.StatusOK, true, false},
		{"empty string clears", `{"due_date": ""}`, http.StatusOK, true, false},
		{"absent leaves alone", `{"title": "x"}`, http.StatusOK, false, false},
		{"date sets", `{"due_date": "2026-06-01"}`, http.StatusOK, false, true},
		{"garbage rejected", `{"due_date": "next tuesday"}`, http.StatusBadRequest, false, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			uc := &stubTaskUsecase{}
			w := serve(t, http.MethodPatch, "/tasks/:id", "/tasks/"+id, tc.body, NewTaskController(uc).UpdateTask)
			require.Equal(t, tc.wantCode, w.Code, w.Body.String())
			if tc.wantCode != http.StatusOK {
				return
			}
			assert.Equal(t, tc.wantClear, uc.lastUpdate.ClearDueDate)
			assert.Equal(t, tc.wantDate, uc.lastUpdate.DueDate != nil)
		})
	}
}

func TestTaskController_RejectsBadIDsAndDates(t *testing.T) {
	ctrl := NewTaskController(&stubTaskUsecase{})

	w := serve(t, http.MethodPatch, "/tasks/:id", "/tasks/not-a-uuid", `{}`, ctrl.UpdateTask)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	w = serve(t, http.MethodPost, "/tasks", "/tasks", `{"title":"x","due_date":"2026-13-45"}`, ctrl.CreateTask)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	w = serve(t, http.MethodPost, "/tasks", "/tasks", `{"due_date":"2026-01-01"}`, ctrl.CreateTask)
	assert.Equal(t, http.StatusBadRequest, w.Code, "title is required")
}

func TestTaskController_CreateParsesDate(t *testing.T) {
	uc := &stubTaskUsecase{}
	w := serve(t, http.MethodPost, "/tasks", "/tasks", `{"title":"Ship","due_date":"2026-06-01"}`, NewTaskController(uc).CreateTask)
	require.Equal(t, http.StatusCreated, w.Code)
	require.NotNil(t, uc.lastCreate.DueDate)
	assert.Equal(t, time.Date(2026, 6, 1, 0, 0, 0, 0, time.UTC), *uc.lastCreate.DueDate)
}

func TestTaskController_ListPassesPagination(t *testing.T) {
	uc := &stubTaskUsecase{}
	w := serve(t, http.MethodGet, "/tasks", "/tasks?limit=200&offset=400&is_recurring=false", "", NewTaskController(uc).ListTasks)
	require.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, 200, uc.lastFilter.Limit)
	assert.Equal(t, 400, uc.lastFilter.Offset)
}

/* ─── Habits ────────────────────────────────────────── */

func TestHabitController_DeleteRejectsNonUUID(t *testing.T) {
	m := new(MockHabitUsecase)
	w := serve(t, http.MethodDelete, "/habits/:id", "/habits/hab-01", "", NewHabitController(m).DeleteHabit)
	assert.Equal(t, http.StatusBadRequest, w.Code)
	m.AssertNotCalled(t, "DeleteHabit", mock.Anything, mock.Anything, mock.Anything)
}

func TestHabitController_DeleteMissingHabitIs404(t *testing.T) {
	m := new(MockHabitUsecase)
	m.On("DeleteHabit", mock.Anything, mock.Anything, mock.Anything).Return(domain.ErrHabitNotFound)
	w := serve(t, http.MethodDelete, "/habits/:id", "/habits/"+uuid.New().String(), "", NewHabitController(m).DeleteHabit)
	assert.Equal(t, http.StatusNotFound, w.Code)
}

func TestHabitController_CheckinDates(t *testing.T) {
	route, target := "/habits/:id/checkin", "/habits/"+uuid.New().String()+"/checkin"

	m := new(MockHabitUsecase)
	w := serve(t, http.MethodPost, route, target, `{"date":"yesterday"}`, NewHabitController(m).CheckinHabit)
	assert.Equal(t, http.StatusBadRequest, w.Code, "an invalid date is rejected, not silently replaced")

	m = new(MockHabitUsecase)
	m.On("CheckinHabit", mock.Anything, mock.Anything, mock.Anything, time.Time{}).Return(&domain.HabitStreak{}, nil)
	w = serve(t, http.MethodPost, route, target, "", NewHabitController(m).CheckinHabit)
	assert.Equal(t, http.StatusOK, w.Code, "an empty body checks in today")
	m.AssertExpectations(t)
}

/* ─── Focus ─────────────────────────────────────────── */

type stubFocusUsecase struct {
	usecase.FocusUsecase
	stats *domain.FocusStats
	err   error
}

func (s *stubFocusUsecase) GetStats(context.Context, uuid.UUID) (*domain.FocusStats, error) {
	return s.stats, s.err
}

func (s *stubFocusUsecase) EndSession(_ context.Context, id, _ uuid.UUID, seconds int, _ json.RawMessage, done bool) (*domain.FocusSession, error) {
	return &domain.FocusSession{ID: id, DurationSeconds: seconds, IsCompleted: done}, nil
}

func TestFocusController_Stats(t *testing.T) {
	uc := &stubFocusUsecase{stats: &domain.FocusStats{CurrentStreakDays: 4}}
	w := serve(t, http.MethodGet, "/focus/stats", "/focus/stats", "", NewFocusController(uc).GetStats)
	require.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), `"current_streak_days":4`)

	uc = &stubFocusUsecase{err: domain.ErrInternal}
	w = serve(t, http.MethodGet, "/focus/stats", "/focus/stats", "", NewFocusController(uc).GetStats)
	assert.Equal(t, http.StatusInternalServerError, w.Code, "repository failures are reported, not hidden")
}

func TestFocusController_UpdateSessionValidation(t *testing.T) {
	ctrl := NewFocusController(&stubFocusUsecase{})
	route, target := "/focus/sessions/:id", "/focus/sessions/"+uuid.New().String()

	w := serve(t, http.MethodPatch, route, target, `{"duration_seconds": -5}`, ctrl.UpdateSession)
	assert.Equal(t, http.StatusBadRequest, w.Code)

	w = serve(t, http.MethodPatch, route, target, `{"duration_seconds": 1500, "is_completed": true}`, ctrl.UpdateSession)
	assert.Equal(t, http.StatusOK, w.Code)
}

/* ─── Analytics ─────────────────────────────────────── */

type stubAnalyticsUsecase struct {
	usecase.AnalyticsUsecase
	days int
}

func (s *stubAnalyticsUsecase) GetTrends(_ context.Context, _ uuid.UUID, days int) ([]usecase.TrendItem, error) {
	s.days = days
	return []usecase.TrendItem{}, nil
}

func (s *stubAnalyticsUsecase) GetOverview(context.Context, uuid.UUID) (*usecase.AnalyticsOverview, error) {
	return nil, domain.ErrInternal
}

func TestAnalyticsController(t *testing.T) {
	uc := &stubAnalyticsUsecase{}
	ctrl := NewAnalyticsController(uc)

	w := serve(t, http.MethodGet, "/trends", "/trends?days=90", "", ctrl.GetTrends)
	require.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, 90, uc.days)

	w = serve(t, http.MethodGet, "/trends", "/trends?days=abc", "", ctrl.GetTrends)
	require.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, 14, uc.days, "falls back to the default window")

	w = serve(t, http.MethodGet, "/overview", "/overview", "", ctrl.GetOverview)
	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.True(t, strings.Contains(w.Body.String(), `"success":false`))
}
