from vendor.routing_dsl import Url

from handlers import GetHandler

PUBLIC_ROUTES = (
    Url('/public/orders', GetHandler, name='orders'),
)
