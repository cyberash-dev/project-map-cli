package impl

import (
	"context"
	"fmt"
	"net/http"

	"example.com/own-client/transport"
)

// The transport is a named field, not an embedding: the client claims no sink
// through an ancestor.
type Client struct {
	Client transport.Client
}

func (c *Client) makeRequest(ctx context.Context, request transport.Request, strict bool) ([]byte, error) {
	return c.Client.MakeRequestRaw(ctx, request)
}

func (c *Client) GetOrder(ctx context.Context, merchantID string, orderID string) ([]byte, error) {
	r := transport.Request{
		APIMethod: fmt.Sprintf("/api/v1/merchants/%s/orders/%s", merchantID, orderID),
		Method:    http.MethodGet,
	}
	return c.makeRequest(ctx, r, false)
}

func (c *Client) CreateOrder(ctx context.Context) ([]byte, error) {
	r := transport.Request{
		APIMethod: "/api/v1/orders",
		Method:    http.MethodPost,
	}
	return c.makeRequest(ctx, r, true)
}

func (c *Client) GetDiscount(ctx context.Context, orderID string) ([]byte, error) {
	r := transport.Request{
		APIMethod: fmt.Sprintf("/api/v1/orders/%[1]s/discount/100%%", orderID),
		Method:    http.MethodGet,
	}
	return c.makeRequest(ctx, r, false)
}

func (c *Client) Dynamic(ctx context.Context, format string, id int) ([]byte, error) {
	r := transport.Request{
		APIMethod: fmt.Sprintf(format, id),
		Method:    verb(),
	}
	return c.makeRequest(ctx, r, true)
}

func verb() string { return "GET" }
