package impl

import (
	"context"

	"example.com/own-client/transport"
)

// Not the declared type: its wrapper of the same name is no sink.
type Other struct{}

func (o *Other) makeRequest(ctx context.Context, request transport.Request, strict bool) ([]byte, error) {
	return nil, nil
}

func (o *Other) Ping(ctx context.Context) ([]byte, error) {
	r := transport.Request{APIMethod: "/ping", Method: "GET"}
	return o.makeRequest(ctx, r, false)
}
