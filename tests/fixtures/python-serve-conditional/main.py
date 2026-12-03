from aiohttp import web

from apps import InternalApplication, PublicApplication


def main(internal):
    app = InternalApplication() if internal else PublicApplication()

    web.run_app(app, port=8080)
