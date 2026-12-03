package api

import (
	"net/http"

	"github.com/labstack/echo/v4"
)

const eventsPath = "/events"

type handlers struct{}

func (h *handlers) Handle(c echo.Context) error { return nil }

type lookalike struct{}

func (l *lookalike) GET(path string, handler any) {}

type RouterConfig struct {
	Echo     *echo.Echo
	Handlers *handlers
	Other    *lookalike
}

func RegisterAll(config RouterConfig) {
	registerOrders(config)
	registerEvents(config)
	config.Other.GET("/lookalike", config.Handlers.Handle)
	registerShared(config.Echo.Group("/left"), config.Handlers)
	registerShared(config.Echo.Group("/right"), config.Handlers)
	deferred := func() {
		config.Echo.GET("/deferred", config.Handlers.Handle)
	}
	_ = deferred
}

func registerShared(group *echo.Group, h *handlers) {
	group.GET("/shared", h.Handle)
}

func registerOrders(config RouterConfig) {
	v1 := config.Echo.Group("/v1")

	orders := v1.Group("/orders")
	orders.POST("", config.Handlers.Handle)
	orders.GET("/:order_id", config.Handlers.Handle)

	operations := orders.Group("/operations")
	operations.POST("", config.Handlers.Handle)
}

func registerEvents(config RouterConfig) {
	config.Echo.Group("/v1").POST(eventsPath, config.Handlers.Handle)
	config.Echo.Add(http.MethodPut, "/raw", config.Handlers.Handle)
	config.Echo.Any("/any", config.Handlers.Handle)
}

func RegisterAdmin(group *echo.Group, h *handlers) {
	group.DELETE("/cache", h.Handle)
}
