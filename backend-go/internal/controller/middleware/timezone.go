package middleware

import (
	"strings"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/gin-gonic/gin"
)

// TimezoneHeader carries the client's IANA timezone, e.g. "Africa/Lagos".
const TimezoneHeader = "X-Timezone"

// TimezoneMiddleware attaches the client's timezone to the request context so that
// "today", "this week" and per-day totals follow the user's calendar. Missing or
// unknown zones fall back to UTC.
func TimezoneMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		loc := time.UTC
		if name := strings.TrimSpace(c.GetHeader(TimezoneHeader)); name != "" && name != "Local" {
			if parsed, err := time.LoadLocation(name); err == nil {
				loc = parsed
			}
		}
		c.Request = c.Request.WithContext(domain.WithLocation(c.Request.Context(), loc))
		c.Next()
	}
}
