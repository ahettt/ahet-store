"""Keep a product's denormalized rating fields in step with its reviews.

average_rating and reviews_count live on Product so catalog pages need no extra
query. Recomputing on every save/delete covers all write paths (the API, the
admin, seed commands), not only the review endpoint.
"""
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import Review


@receiver(post_save, sender=Review)
@receiver(post_delete, sender=Review)
def update_product_rating(sender, instance, **kwargs):
    product = instance.product
    if product.pk is not None:
        product.recompute_rating()
