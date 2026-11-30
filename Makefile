.PHONY: dev build start lint typecheck test clean

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

lint:
	npm run lint

typecheck:
	npx tsc --noEmit

test:
	npm test

clean:
	rm -rf .next out .var/* .cache/* .tmp/*
