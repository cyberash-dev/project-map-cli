package api

import (
	"net/http"

	"example.org/framework/webapp"

	"sample/internal/api/paths"
)

const rulesPath = "/rules"

type app struct {
	withBank     bool
	withDatabase bool
}

func (a *app) handle(w http.ResponseWriter, r *http.Request) {}

func (a *app) GetRoutes() []webapp.Route {
	routes := []webapp.Route{
		{
			Path:   "/ping",
			Method: "GET",
			Fn:     a.handle,
		},
		{
			Path:   paths.Inbox,
			Method: http.MethodPost,
			Fn:     a.handle,
		},
		{
			Path:    "/any/{name}",
			Methods: []string{"GET", "PUT"},
			Fn:      a.handle,
		},
		{
			Path: "/bare",
			Fn:   a.handle,
		},
		{
			Path:   a.runtimePath(),
			Method: "GET",
			Fn:     a.handle,
		},
	}
	if a.withBank {
		routes = append(routes, webapp.Route{
			Path:   "/bank",
			Method: "POST",
			Fn:     a.handle,
		})
	}
	if a.withDatabase {
		routes = append(routes, a.databaseRoutes()...)
	}
	return routes
}

func (a *app) databaseRoutes() []webapp.Route {
	return []webapp.Route{
		{Path: rulesPath + "/{id}", Method: "DELETE", Fn: a.handle},
	}
}

func (a *app) orphanRoutes() []webapp.Route {
	return []webapp.Route{
		{Path: "/orphan", Method: "GET", Fn: a.handle},
	}
}

func (a *app) runtimePath() string {
	return "/runtime"
}
