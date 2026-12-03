package api

type lookalike struct{}

func (l *lookalike) GET(path string, handler any) {}

func Register(router *lookalike) {
	router.GET("/lookalike", nil)
}
