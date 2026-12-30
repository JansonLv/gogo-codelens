package greeting

type Greeter interface {
	Greet(string) string
	Language() string
}

func Welcome(g Greeter) string {
	return g.Greet("world")
}

func Announce(g Greeter) string {
	return g.Greet(g.Language())
}
