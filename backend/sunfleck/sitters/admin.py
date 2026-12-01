from django.contrib import admin

from sunfleck.sitters.models import SitterLink


@admin.register(SitterLink)
class SitterLinkAdmin(admin.ModelAdmin[SitterLink]):
    list_display = ("sitter_name", "household", "starts_on", "ends_on")
    exclude = ("token_hash",)
