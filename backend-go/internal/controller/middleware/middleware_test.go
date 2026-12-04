package middleware

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func init() { gin.SetMode(gin.TestMode) }

func TestParseOrigins(t *testing.T) {
	got := ParseOrigins(" https://a.com , https://b.com/ ,, ")
	want := []string{"https://a.com", "https://b.com"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("ParseOrigins = %q, want %q", got, want)
	}
}

func corsRequest(t *testing.T, allowed []string, origin, method string) *httptest.ResponseRecorder {
	t.Helper()
	r := gin.New()
	r.Use(CORSMiddleware(allowed))
	r.GET("/x", func(c *gin.Context) { c.Status(http.StatusOK) })
	req := httptest.NewRequest(method, "/x", nil)
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestCORSMiddleware(t *testing.T) {
	allowed := []string{"https://app.example.com"}

	w := corsRequest(t, allowed, "https://app.example.com", http.MethodGet)
	if w.Header().Get("Access-Control-Allow-Origin") != "https://app.example.com" ||
		w.Header().Get("Access-Control-Allow-Credentials") != "true" {
		t.Errorf("listed origin not allowed: %v", w.Header())
	}

	w = corsRequest(t, allowed, "https://evil.example.com", http.MethodGet)
	if w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Errorf("unlisted origin was allowed")
	}

	w = corsRequest(t, []string{"*"}, "https://any.example.com", http.MethodGet)
	if w.Header().Get("Access-Control-Allow-Origin") != "*" || w.Header().Get("Access-Control-Allow-Credentials") != "" {
		t.Errorf("wildcard must allow any origin without credentials: %v", w.Header())
	}

	w = corsRequest(t, allowed, "https://app.example.com", http.MethodOptions)
	if w.Code != http.StatusNoContent {
		t.Errorf("preflight status = %d", w.Code)
	}
}

func TestTimezoneMiddleware(t *testing.T) {
	cases := map[string]string{
		"Africa/Lagos": "Africa/Lagos",
		"":             "UTC",
		"Not/AZone":    "UTC",
		"Local":        "UTC",
	}
	for header, want := range cases {
		r := gin.New()
		r.Use(TimezoneMiddleware())
		var got string
		r.GET("/x", func(c *gin.Context) { got = domain.LocationFrom(c.Request.Context()).String() })
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		if header != "" {
			req.Header.Set(TimezoneHeader, header)
		}
		r.ServeHTTP(httptest.NewRecorder(), req)
		if got != want {
			t.Errorf("header %q: location = %q, want %q", header, got, want)
		}
	}
}

func TestJWTAuthMiddleware(t *testing.T) {
	mgr := usecase.NewJWTManager("test-secret-test-secret-test-secret!", time.Minute, time.Hour)
	userID := uuid.New()
	tokens, err := mgr.GenerateTokenPair(&domain.User{ID: userID, Email: "a@b.c", Username: "a"})
	if err != nil {
		t.Fatal(err)
	}

	call := func(header string) (int, uuid.UUID) {
		r := gin.New()
		var seen uuid.UUID
		r.GET("/x", JWTAuthMiddleware(mgr), func(c *gin.Context) {
			seen, _ = GetUserID(c)
			c.Status(http.StatusOK)
		})
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		if header != "" {
			req.Header.Set("Authorization", header)
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code, seen
	}

	if code, seen := call("Bearer " + tokens.AccessToken); code != http.StatusOK || seen != userID {
		t.Errorf("access token: status %d, user %v", code, seen)
	}
	if code, _ := call("Bearer " + tokens.RefreshToken); code != http.StatusUnauthorized {
		t.Errorf("refresh token used as access token: status %d, want 401", code)
	}
	if code, _ := call(""); code != http.StatusUnauthorized {
		t.Errorf("missing header: status %d", code)
	}
	if code, _ := call("Token " + tokens.AccessToken); code != http.StatusUnauthorized {
		t.Errorf("wrong scheme: status %d", code)
	}
}
