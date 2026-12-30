package greeting

type English struct{}

func (English) Greet(name string) string {
	return "Hello, " + name
}

func (English) Language() string {
	return "English"
}

func (English) Accent() string {
	return "UK"
}
