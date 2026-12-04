package clients

import billing "example.com/lib/audit"

type Audit struct {
	Trail billing.Client
}
