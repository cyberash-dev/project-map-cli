package service

import "context"

// The port is declared next to the code that calls it.
type DescriptorIssuer interface {
	IssueDescriptor(ctx context.Context, owner string) (string, error)
}

type Bindings struct {
	descriptors DescriptorIssuer
}

func (b *Bindings) Admit(ctx context.Context, owner string) (string, error) {
	return b.descriptors.IssueDescriptor(ctx, owner)
}
