from vendor_interactions import AbstractInteractionClient

from settings import config


class CardsClient(AbstractInteractionClient):
    BASE_URL = config.CARDS_API_URL

    async def list_cards(self, uid):
        url = self.endpoint_url('/api/v1/cards')
        return await self.get(interaction_method='list_cards', url=url, params={'uid': uid})

    async def get_card(self, card_id):
        url = self.endpoint_url(f'/api/v1/cards/{card_id}')
        return await self.get(interaction_method='get_card', url=url)

    async def by_other_helper(self, card_id):
        url = self.signed_url('/api/v1/signed')
        return await self.get(interaction_method='by_other_helper', url=url)

    async def by_foreign_instance(self, other):
        url = other.endpoint_url('/api/v1/foreign')
        return await self.get(interaction_method='by_foreign_instance', url=url)

    async def rebound(self, card_id):
        url = self.endpoint_url('/api/v1/first')
        url = card_url(card_id)
        return await self.get(interaction_method='rebound', url=url)

    async def bound_after_the_call(self, card_id):
        response = await self.get(interaction_method='bound_after_the_call', url=url)
        url = self.endpoint_url('/api/v1/late')
        return response
