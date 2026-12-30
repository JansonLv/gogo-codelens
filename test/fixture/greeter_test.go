package greeting

import "testing"

type Stub struct{}

func (Stub) Greet(string) string { return "stub" }
func (Stub) Language() string    { return "stub" }

type WithAccent interface {
	Accent() string
}

func TestWelcome(t *testing.T) {
	var real Greeter = English{}
	var fake Greeter = Stub{}
	if Welcome(real) != "Hello, world" || fake.Greet("") != "stub" {
		t.Error("unexpected greeting")
	}
}
