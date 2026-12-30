package greeting

type DirectChoice interface {
	UseDirectChoice()
}

type TestOnlyChoice interface {
	UseTestOnlyChoice()
}

type MockRealChoice struct{}

func (MockRealChoice) UseDirectChoice() {
}

// The only use is in a Go test.
func referenceOnlyInTest() {
}

// Deliberately unused.
func unusedProbe() {
}

// Two interfaces in this file provide reverse, same-file navigation.
type ReaderOne interface {
	ReadForLens()
}

type ReaderTwo interface {
	ReadForLens()
}

type SharedReader struct{}

func (SharedReader) ReadForLens() {
}
