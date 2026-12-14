from slug.utils import slugify


def test_slugify():
    assert slugify("Hello World") == "hello-world"
    assert slugify("Hello  World") == "hello-world"
