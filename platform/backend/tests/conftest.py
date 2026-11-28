import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="pzh-test-")
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_tmp}/test.db")
os.environ.setdefault("MEDIA_ROOT", f"{_tmp}/media")
os.environ.setdefault("SEED_DEMO", "true")
os.environ.setdefault("SPEAKER_ENGINE", "lite")
