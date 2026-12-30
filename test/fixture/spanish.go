package greeting

type Spanish struct{}

func (Spanish) Greet(name string) string {
	return "Hola, " + name
}

func (Spanish) Language() string {
	return "Español"
}
