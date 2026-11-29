import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    run_dir: str | None = None
    device: str = "cpu"
    max_words: int = 128
    max_word_chars: int = 100
    max_input_chars: int = 4096
    max_nonmanual: int = 16
    max_frames: int = 1800
    # 문장 경로 (2026-11-14). mode="word"이면 예전과 똑같다.
    mode: str = "word"                       # "word" | "sentence"
    gloss_table: str | None = None           # 글로스 표 v2 JSON
    translator: str = "stub"                 # "stub" | "module:function" (load_translator)
    translator_path: str | None = None       # 실제 번역기의 학습 결과 JSON
    sentence_generator: str = "synthetic"    # "synthetic" | "word" | "module:function"
    sentence_run_dir: str | None = None      # 실제 문장 생성기 run 폴더
    sentence_signer: str | None = None
    # 문장 속 W: 단위 (2026-11-29). 비워 두면 문장 run의 generator.json 설정 그대로다.
    sentence_word_source: str | None = None  # "model" | "exemplar" | "word_model" | "word_tokens"
    sentence_word_run_dir: str | None = None # 단어 GPT 묶음 (word_model · word_tokens)
    # 예가 적은 S: 단위를 실제 사람 토큰으로 (2026-11-29). 비워 두면 예전과 같다.
    sentence_s_tokens: str | None = None     # s_tokens.json (gen.build_s_tokens)
    sentence_s_token_max_count: int | None = None  # 학습 예가 이 수 미만인 S: 단위만 (기본 50)
    segments: bool = True                    # 문장 모드에서 응답 segments를 채울지
    verify_page: bool = True                 # GET /verify
    # 읽기 경로 (2026-11-15). 비워 두면 POST /recognize 는 503 이다.
    recog_run_dir: str | None = None         # 읽는 모델 run 폴더 (model.pt 가 든 곳)

    def __post_init__(self):
        for name in ("max_words", "max_word_chars", "max_input_chars", "max_nonmanual", "max_frames"):
            if getattr(self, name) <= 0:
                raise ValueError(f"{name} must be positive")
        if self.mode not in ("word", "sentence"):
            raise ValueError("mode must be word or sentence")

    @classmethod
    def from_env(cls):
        env = os.environ.get
        limits = {name: int(env(f"SIGN_{name.upper()}", field.default))
                  for name, field in cls.__dataclass_fields__.items() if name.startswith("max_")}
        flag = lambda key, default: env(key, "1" if default else "0").strip().lower() not in ("0", "false", "off", "no")
        return cls(run_dir=env("SIGN_RUN_DIR"), device=env("SIGN_DEVICE", "cpu"),
                   mode=env("SIGN_MODE", "word"), gloss_table=env("SIGN_GLOSS_TABLE"),
                   translator=env("SIGN_TRANSLATOR", "stub"), translator_path=env("SIGN_TRANSLATOR_PATH"),
                   sentence_generator=env("SIGN_SENTENCE_GENERATOR", "synthetic"),
                   sentence_run_dir=env("SIGN_SENTENCE_RUN_DIR"), sentence_signer=env("SIGN_SENTENCE_SIGNER"),
                   sentence_word_source=env("SIGN_SENTENCE_WORD_SOURCE"),
                   sentence_word_run_dir=env("SIGN_SENTENCE_WORD_RUN_DIR"),
                   sentence_s_tokens=env("SIGN_SENTENCE_S_TOKENS"),
                   sentence_s_token_max_count=int(env("SIGN_SENTENCE_S_TOKEN_MAX_COUNT")) if env("SIGN_SENTENCE_S_TOKEN_MAX_COUNT") else None,
                   segments=flag("SIGN_SEGMENTS", True), verify_page=flag("SIGN_VERIFY_PAGE", True),
                   recog_run_dir=env("SIGN_RECOG_RUN_DIR"),
                   **limits)
