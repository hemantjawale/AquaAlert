import pytest

from app.db import database_url


@pytest.mark.parametrize("scheme", ["postgresql", "postgresql+psycopg2", "postgres"])
def test_neon_url_keeps_credentials_and_tls_settings(scheme):
    url = database_url(
        f"{scheme}://owner:pa%40ss@ep-example.neon.tech/neondb"
        "?sslmode=require&channel_binding=require",
        hosted=True,
    )
    assert url.drivername == "postgresql+psycopg2"
    assert url.password == "pa@ss"
    assert url.query == {"sslmode": "require", "channel_binding": "require"}


@pytest.mark.parametrize("raw", ["", "sqlite:///local.db", "postgresql://", "invalid"])
def test_render_never_falls_back_to_local_storage(raw):
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        database_url(raw, hosted=True)


def test_local_default_is_sqlite():
    assert database_url("", hosted=False).drivername == "sqlite"
