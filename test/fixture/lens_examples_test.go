package greeting

import "testing"

type temporaryChoice struct{}

func (temporaryChoice) UseDirectChoice() {
}
func (temporaryChoice) UseTestOnlyChoice() {
}

func TestLensExample(t *testing.T) {
	referenceOnlyInTest()
}
