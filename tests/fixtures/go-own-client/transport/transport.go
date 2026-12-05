package transport

import "context"

type Request struct {
	APIMethod string
	Method    string
}

type Client struct{}

func (c *Client) MakeRequestRaw(ctx context.Context, request Request) ([]byte, error) {
	return nil, nil
}
