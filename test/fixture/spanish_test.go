package greeting

import "testing"

type Fake struct{}

func (Fake) Greet(string) string { return "fake" }
func (Fake) Language() string    { return "fake" }

func TestAnnounce(t *testing.T) {
	var real Greeter = Spanish{}
	var fake Greeter = Fake{}
	if Announce(real) != "Hola, Español" || fake.Greet("") != "fake" {
		t.Error("unexpected greeting")
	}
}
