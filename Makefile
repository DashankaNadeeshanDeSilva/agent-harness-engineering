.PHONY: test test-harness test-build test-js build serve

test: test-harness test-build test-js

test-harness:
	cd harness && uv run pytest -q

test-build:
	cd course/build && uv run pytest -q

test-js: build
	node --test "course/src/**/*.test.js"

build:
	cd course/build && uv run python -m coursebuild build --root ../..

serve:
	python3 -m http.server 8765 -d course/dist
