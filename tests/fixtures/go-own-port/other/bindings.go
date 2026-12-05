package other

import "context"

// A namesake in another package is another type.
type DescriptorIssuer interface {
	IssueDescriptor(ctx context.Context, owner string) (string, error)
}

type Shadow struct {
	descriptors DescriptorIssuer
}

func (s *Shadow) Admit(ctx context.Context, owner string) (string, error) {
	return s.descriptors.IssueDescriptor(ctx, owner)
}
