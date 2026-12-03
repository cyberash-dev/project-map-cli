package api

import (
	"example.org/elsewhere/webapp"
)

func ForeignRoutes() []webapp.Route {
	return []webapp.Route{
		{Path: "/foreign", Method: "GET"},
	}
}
