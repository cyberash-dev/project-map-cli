from aiohttp import web

from routes.internal import INTERNAL_ROUTES
from routes.public import PUBLIC_ROUTES


class PublicApplication(web.Application):
    _urls = (
        PUBLIC_ROUTES,
    )


class InternalApplication(web.Application):
    _urls = (
        INTERNAL_ROUTES,
    )
