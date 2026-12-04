package service

import (
	"context"

	"example.com/lib/billing"
	"example.com/lib/external"
	"example.com/svc/clients"
)

type Notifier interface {
	Notify(ctx context.Context) error
}

type Repo struct {
	Clients clients.Clients
}

type Orders struct {
	billing  billing.Client
	archive  *billing.Client
	notifier Notifier
}

func (o *Orders) Pay(ctx context.Context) error {
	return o.billing.Charge(ctx)
}

func (o *Orders) Close(ctx context.Context) error {
	return o.archive.Seal(ctx)
}

func (o *Orders) Announce(ctx context.Context) error {
	return o.notifier.Notify(ctx)
}

func (o *Orders) Void(ctx context.Context) error {
	local := o.billing
	return local.Cancel(ctx)
}

func Refund(ctx context.Context, repo *Repo) error {
	return repo.Clients.Billing.Refund(ctx)
}

func Record(ctx context.Context, audit *clients.Audit) error {
	return audit.Trail.Write(ctx)
}

func Export(ctx context.Context, holder *external.Holder) error {
	return holder.Billing.Export(ctx)
}
