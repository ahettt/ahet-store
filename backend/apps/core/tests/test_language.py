"""API error messages follow the Accept-Language header the UI sends."""
import pytest

LOGIN = "/api/auth/login"
BODY = {"email": "nobody@example.com", "password": "wrong-password"}


@pytest.mark.django_db
def test_messages_default_to_ukrainian(api):
    resp = api.post(LOGIN, BODY, content_type="application/json")
    assert resp.json()["detail"] == "Невірний email або пароль"


@pytest.mark.django_db
def test_english_when_the_client_asks_for_it(api):
    resp = api.post(LOGIN, BODY, content_type="application/json", HTTP_ACCEPT_LANGUAGE="en")
    assert resp.json()["detail"] == "Wrong email or password"
