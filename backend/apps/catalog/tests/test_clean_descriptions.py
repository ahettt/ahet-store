from apps.catalog.management.commands.clean_descriptions import clean, end_on_sentence


def test_cut_tail_is_dropped_back_to_the_last_sentence():
    text = "Перше речення. Друге речення закінчене. Третє обірване на півсло"
    assert end_on_sentence(text) == "Перше речення. Друге речення закінчене."


def test_complete_text_is_left_alone():
    assert end_on_sentence("Усе гаразд.") == "Усе гаразд."
    assert end_on_sentence("") == ""


def test_short_text_without_a_sentence_end_gets_an_ellipsis():
    assert end_on_sentence("Короткий опис без крапки") == "Короткий опис без крапки…"


def test_a_late_cut_with_an_early_sentence_end_keeps_the_text():
    text = "Вступ. " + "дуже довгий абзац без жодної крапки " * 5
    assert end_on_sentence(text).endswith("крапки…")


def test_clean_strips_css_and_fixes_the_tail():
    assert clean("p:first-child Опис товару. Обірва") == "Опис товару."
