"""The product's average_rating / reviews_count follow every review write,
including ones that bypass the API (admin, seed commands)."""
import pytest

from apps.reviews.models import Review


@pytest.mark.django_db
def test_counters_follow_orm_creates_and_deletes(make_user, product_factory):
    product = product_factory()
    Review.objects.create(user=make_user("a"), product=product, rating=2)
    r = Review.objects.create(user=make_user("b"), product=product, rating=4)
    product.refresh_from_db()
    assert product.reviews_count == 2
    assert float(product.average_rating) == 3.0

    r.delete()
    product.refresh_from_db()
    assert product.reviews_count == 1
    assert float(product.average_rating) == 2.0
