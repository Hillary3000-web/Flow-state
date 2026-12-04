package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/flowstate/backend/internal/controller"
	"github.com/flowstate/backend/internal/controller/middleware"
	"github.com/flowstate/backend/internal/repository"
	"github.com/flowstate/backend/internal/repository/db"
	"github.com/flowstate/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	loadEnvFile(".env")

	// 1. Environment Configurations
	port := getEnv("PORT", "8080")
	dbURL := getEnv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/flowstate?sslmode=disable")
	jwtSecret := os.Getenv("JWT_SECRET")
	if len(jwtSecret) < 32 {
		if gin.Mode() == gin.ReleaseMode {
			log.Fatal("JWT_SECRET must be set to at least 32 characters in release mode")
		}
		log.Println("WARNING: JWT_SECRET is unset or shorter than 32 characters; using an insecure development secret")
		jwtSecret = "flowstate-insecure-development-secret-do-not-use"
	}
	corsRaw := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000")
	corsOrigins := middleware.ParseOrigins(corsRaw)

	log.Println("Starting FlowState API...")

	// 2. Database Connection (PostgreSQL with pgxpool)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	poolConfig, err := pgxpool.ParseConfig(dbURL)
	if err != nil {
		log.Fatalf("Failed to parse database configuration: %v", err)
	}
	// Disable prepared statement caching for Supabase's PgBouncer transaction pooler
	poolConfig.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol
	poolConfig.MaxConns = 15
	poolConfig.MinConns = 2
	poolConfig.MaxConnLifetime = 1 * time.Hour
	poolConfig.MaxConnIdleTime = 30 * time.Minute

	dbPool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		log.Fatalf("Unable to connect to database: %v", err)
	}
	defer dbPool.Close()

	if err := dbPool.Ping(ctx); err != nil {
		log.Printf("Warning: Database ping failed (%v). Ensure PostgreSQL is running.", err)
	} else {
		log.Println("Database connection pool established successfully.")
		if err := checkSchema(ctx, dbPool); err != nil {
			log.Printf("ERROR: the database schema is out of date (%v). Apply the migrations in db/migrations.", err)
		}
	}

	// 3. Dependency Injection
	queries := db.New(dbPool)

	// Repositories
	userRepo := repository.NewUserRepository(queries)
	habitRepo := repository.NewHabitRepository(queries)
	taskRepo := repository.NewTaskRepository(queries)
	focusRepo := repository.NewFocusRepository(queries)

	// JWT Manager & Usecases
	jwtMgr := usecase.NewJWTManager(jwtSecret, 60*time.Minute, 7*24*time.Hour)
	var authOpts []usecase.AuthOption
	if googleClientID := strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")); googleClientID != "" {
		authOpts = append(authOpts, usecase.WithGoogleVerifier(usecase.NewGoogleVerifier(googleClientID)))
		log.Println("Sign in with Google enabled.")
	} else {
		log.Println("GOOGLE_CLIENT_ID is not set; Sign in with Google is disabled.")
	}
	authUsecase := usecase.NewAuthUsecase(userRepo, jwtMgr, authOpts...)
	habitUsecase := usecase.NewHabitUsecase(habitRepo, taskRepo)
	taskUsecase := usecase.NewTaskUsecase(taskRepo)
	focusUsecase := usecase.NewFocusUsecase(focusRepo)
	analyticsUsecase := usecase.NewAnalyticsUsecase(taskRepo, focusRepo)

	// Controllers
	userCtrl := controller.NewUserController(authUsecase)
	habitCtrl := controller.NewHabitController(habitUsecase)
	taskCtrl := controller.NewTaskController(taskUsecase)
	focusCtrl := controller.NewFocusController(focusUsecase)
	analyticsCtrl := controller.NewAnalyticsController(analyticsUsecase)

	// 4. Gin Router Setup
	router := gin.Default()

	// Global Middleware
	router.Use(middleware.CORSMiddleware(corsOrigins))
	router.Use(middleware.TimezoneMiddleware())

	// Health Check / Readiness Probe
	router.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "ok",
			"service": "FlowState API (Go/Clean Architecture)",
			"time":    time.Now().UTC(),
		})
	})

	// Readiness: reports unhealthy when the database is unreachable.
	router.GET("/health", func(c *gin.Context) {
		pingCtx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()
		if err := dbPool.Ping(pingCtx); err != nil {
			log.Printf("health check: database ping failed: %v", err)
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unhealthy", "database": "unreachable"})
			return
		}
		if err := checkSchema(pingCtx, dbPool); err != nil {
			log.Printf("health check: database schema is out of date: %v", err)
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unhealthy", "database": "schema out of date: apply db/migrations"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "healthy", "database": "ok"})
	})

	// 5. API v1 Routing
	v1 := router.Group("/api/v1")
	{
		// Auth Routes
		authGroup := v1.Group("/auth")
		{
			authGroup.POST("/register", userCtrl.Register)
			authGroup.POST("/register/", userCtrl.Register)
			authGroup.POST("/login", userCtrl.Login)
			authGroup.POST("/login/", userCtrl.Login)
			authGroup.POST("/google", userCtrl.GoogleLogin)
			authGroup.POST("/refresh", userCtrl.RefreshToken)
			authGroup.POST("/refresh/", userCtrl.RefreshToken)

			// Protected user profile routes
			protectedAuth := authGroup.Group("", middleware.JWTAuthMiddleware(jwtMgr))
			{
				protectedAuth.GET("/me", userCtrl.GetMe)
				protectedAuth.GET("/me/", userCtrl.GetMe)
				protectedAuth.PATCH("/me", userCtrl.UpdateProfile)
				protectedAuth.PATCH("/me/", userCtrl.UpdateProfile)
				protectedAuth.POST("/change-password", userCtrl.ChangePassword)
				protectedAuth.POST("/change-password/", userCtrl.ChangePassword)
				protectedAuth.POST("/password/change", userCtrl.ChangePassword)
				protectedAuth.POST("/password/change/", userCtrl.ChangePassword)
			}
		}

		// Habits & Streaks (Protected)
		habitsGroup := v1.Group("/habits", middleware.JWTAuthMiddleware(jwtMgr))
		{
			habitsGroup.POST("", habitCtrl.CreateHabit)
			habitsGroup.POST("/", habitCtrl.CreateHabit)
			habitsGroup.GET("", habitCtrl.ListHabits)
			habitsGroup.GET("/", habitCtrl.ListHabits)
			habitsGroup.DELETE("/:id", habitCtrl.DeleteHabit)
			habitsGroup.DELETE("/:id/", habitCtrl.DeleteHabit)
			habitsGroup.POST("/:id/checkin", habitCtrl.CheckinHabit)
			habitsGroup.POST("/:id/checkin/", habitCtrl.CheckinHabit)
			habitsGroup.GET("/:id/streaks", habitCtrl.GetStreakHistory)
			habitsGroup.GET("/:id/streaks/", habitCtrl.GetStreakHistory)
			habitsGroup.GET("/progress", habitCtrl.GetHabitProgress)
			habitsGroup.GET("/progress/", habitCtrl.GetHabitProgress)

			// Daily Checkins
			habitsGroup.POST("/checkins", habitCtrl.CreateDailyCheckin)
			habitsGroup.POST("/checkins/", habitCtrl.CreateDailyCheckin)
			habitsGroup.GET("/checkins/today", habitCtrl.GetDailyCheckin)
			habitsGroup.GET("/checkins/today/", habitCtrl.GetDailyCheckin)
			habitsGroup.GET("/checkins", habitCtrl.ListDailyCheckins)
			habitsGroup.GET("/checkins/", habitCtrl.ListDailyCheckins)
		}

		// Tasks (Protected)
		tasksGroup := v1.Group("/tasks", middleware.JWTAuthMiddleware(jwtMgr))
		{
			tasksGroup.GET("", taskCtrl.ListTasks)
			tasksGroup.GET("/", taskCtrl.ListTasks)
			tasksGroup.POST("", taskCtrl.CreateTask)
			tasksGroup.POST("/", taskCtrl.CreateTask)
			tasksGroup.GET("/:id", taskCtrl.GetTask)
			tasksGroup.GET("/:id/", taskCtrl.GetTask)
			tasksGroup.PATCH("/:id", taskCtrl.UpdateTask)
			tasksGroup.PATCH("/:id/", taskCtrl.UpdateTask)
			tasksGroup.PUT("/:id", taskCtrl.UpdateTask)
			tasksGroup.PUT("/:id/", taskCtrl.UpdateTask)
			tasksGroup.DELETE("/:id", taskCtrl.DeleteTask)
			tasksGroup.DELETE("/:id/", taskCtrl.DeleteTask)
			tasksGroup.POST("/:id/complete", taskCtrl.CompleteTask)
			tasksGroup.POST("/:id/complete/", taskCtrl.CompleteTask)
			tasksGroup.POST("/quick-capture", taskCtrl.QuickCapture)
			tasksGroup.POST("/quick-capture/", taskCtrl.QuickCapture)
			tasksGroup.PATCH("/reorder", taskCtrl.ReorderTasks)
			tasksGroup.PATCH("/reorder/", taskCtrl.ReorderTasks)
		}

		// Focus (Protected)
		focusGroup := v1.Group("/focus", middleware.JWTAuthMiddleware(jwtMgr))
		{
			focusGroup.GET("/sessions", focusCtrl.ListSessions)
			focusGroup.GET("/sessions/", focusCtrl.ListSessions)
			focusGroup.POST("/sessions", focusCtrl.CreateSession)
			focusGroup.POST("/sessions/", focusCtrl.CreateSession)
			focusGroup.GET("/sessions/:id", focusCtrl.GetSession)
			focusGroup.GET("/sessions/:id/", focusCtrl.GetSession)
			focusGroup.PATCH("/sessions/:id", focusCtrl.UpdateSession)
			focusGroup.PATCH("/sessions/:id/", focusCtrl.UpdateSession)
			focusGroup.GET("/stats", focusCtrl.GetStats)
			focusGroup.GET("/stats/", focusCtrl.GetStats)
		}

		// Analytics (Protected)
		analyticsGroup := v1.Group("/analytics", middleware.JWTAuthMiddleware(jwtMgr))
		{
			analyticsGroup.GET("/overview", analyticsCtrl.GetOverview)
			analyticsGroup.GET("/overview/", analyticsCtrl.GetOverview)
			analyticsGroup.GET("/trends", analyticsCtrl.GetTrends)
			analyticsGroup.GET("/trends/", analyticsCtrl.GetTrends)
		}

	}

	// 6. Graceful Server Execution
	srv := &http.Server{
		Addr:         fmt.Sprintf(":%s", port),
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("FlowState API server listening on http://0.0.0.0:%s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server error: %v", err)
		}
	}()

	// Wait for interrupt signal to gracefully shut down
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down FlowState API server...")

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	log.Println("Server gracefully stopped.")
}

func getEnv(key, defaultVal string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return defaultVal
}

func loadEnvFile(path string) {
	data, err := os.ReadFile(path)
	if err != nil {
		return
	}
	lines := strings.Split(string(data), "\n")
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			k := strings.TrimSpace(parts[0])
			v := strings.Trim(strings.TrimSpace(parts[1]), "\"'")
			if os.Getenv(k) == "" {
				os.Setenv(k, v)
			}
		}
	}
}

// checkSchema verifies that columns added by the latest migration exist, so a
// database that missed a migration is reported clearly instead of every query failing.
func checkSchema(ctx context.Context, pool *pgxpool.Pool) error {
	_, err := pool.Exec(ctx, "SELECT provider, google_sub FROM users LIMIT 0")
	return err
}
