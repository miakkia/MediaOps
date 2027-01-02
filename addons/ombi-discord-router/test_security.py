import os
import unittest
from unittest.mock import patch, Mock
import contextlib
import io

import provider_router as router
import app as core


class RouterSecurityTests(unittest.TestCase):
    def test_provider_authentication(self):
        for provider in ("ombi", "seerr"):
            for mode, token, supplied, expected in (
                ("off", "", "", True),
                ("optional", "secret", "", True),
                ("optional", "secret", "wrong", False),
                ("required", "secret", "", False),
                ("required", "secret", "admin' --", False),
                ("required", "secret", "secret", True),
                ("required", "secret", "é", False),
                ("optional", "", "", False),
            ):
                with self.subTest(provider=provider, mode=mode, supplied=supplied):
                    with patch.dict(os.environ, {
                        f"{provider.upper()}_WEBHOOK_AUTH": mode,
                        f"{provider.upper()}_WEBHOOK_TOKEN": token,
                    }):
                        with router.app.test_request_context(
                            f"/{provider}", headers={router.AUTH_HEADER: supplied}
                        ):
                            self.assertEqual(router._authorized(provider), expected)

    def test_invalid_mode_fails_closed(self):
        with patch.dict(os.environ, {"OMBI_WEBHOOK_AUTH": "typo"}):
            with self.assertRaises(RuntimeError):
                router._auth_mode("ombi")

    def test_unauthorized_request_does_not_leak_token(self):
        with patch.dict(os.environ, {
            "SEERR_WEBHOOK_AUTH": "required",
            "SEERR_WEBHOOK_TOKEN": "private-canary",
        }):
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                response = router.app.test_client().post(
                    "/seerr", json={"subject": "admin' --"},
                    headers={router.AUTH_HEADER: "wrong-canary"},
                )
            self.assertEqual(response.status_code, 401)
            for secret in ("private-canary", "wrong-canary"):
                self.assertNotIn(secret, response.get_data(as_text=True))
                self.assertNotIn(secret, output.getvalue())

    def test_webhook_mentions_and_redirects_disabled(self):
        with patch.object(core.requests, "post", return_value=Mock(status_code=204)) as post:
            payload = {"content": "@everyone <@123>", "allowed_mentions": {"parse": ["everyone"]}}
            core.discord_post("https://discord.invalid/webhook", payload)
            self.assertEqual(post.call_args.kwargs["json"]["allowed_mentions"], {"parse": []})
            self.assertFalse(post.call_args.kwargs["allow_redirects"])
            self.assertEqual(payload["allowed_mentions"], {"parse": ["everyone"]})


    def test_discord_error_body_is_not_exposed(self):
        response = Mock(status_code=400)
        response.json.return_value = {"code": 10003, "message": "private-canary"}
        with patch.object(core.requests, "post", return_value=response):
            with self.assertRaises(core.DiscordResponseError) as caught:
                core.discord_post("https://discord.invalid/webhook", {})
        self.assertTrue(core.is_unknown_channel_error(caught.exception))
        self.assertNotIn("private-canary", str(caught.exception))

    def test_other_errors_do_not_trigger_thread_recreation(self):
        response = Mock(status_code=400)
        response.json.return_value = {"code": 123, "message": "contains Unknown Channel text"}
        self.assertFalse(core.is_unknown_channel_error(core.DiscordResponseError("webhook", response)))
        response.json.side_effect = ValueError("private-canary")
        error = core.DiscordResponseError("webhook", response)
        self.assertFalse(core.is_unknown_channel_error(error))
        self.assertNotIn("private-canary", str(error))


if __name__ == "__main__":
    unittest.main()
