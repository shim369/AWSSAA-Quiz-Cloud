"""app.py のテスト。偽のテーブルを使うので AWS にも boto3 にも依存しない。
実行: python3 -m unittest discover -s backend/answers
"""

import base64
import json
import os
import unittest

import app


class FakeTable:
    def __init__(self):
        self.items = []

    def put_item(self, Item):
        self.items.append(Item)


GOOD = {"question_id": "E0012", "domain": "cost", "selected": [2, 0], "correct": True}


def call(body=GOOD, method="POST", headers=None, raw=None, b64=False):
    text = raw if raw is not None else json.dumps(body)
    event = {
        "requestContext": {"http": {"method": method}},
        "headers": headers or {},
        "body": base64.b64encode(text.encode()).decode() if b64 else text,
        "isBase64Encoded": b64,
    }
    res = app.lambda_handler(event)
    return res["statusCode"], json.loads(res["body"])


class HandlerTest(unittest.TestCase):
    def setUp(self):
        self.table = FakeTable()
        app._table = self.table
        os.environ.pop("ORIGIN_SECRET", None)

    def test_saves_valid_answer(self):
        status, body = call()
        self.assertEqual(status, 201)
        (item,) = self.table.items
        self.assertEqual(item["user"], "me")
        self.assertEqual(item["answered_at"], body["answered_at"])
        self.assertEqual(item["selected"], [0, 2])  # 並べ替えて保存
        self.assertTrue(item["correct"])

    def test_base64_body(self):
        self.assertEqual(call(b64=True)[0], 201)

    def test_unknown_fields_are_not_stored(self):
        call({**GOOD, "evil": "x"})
        self.assertNotIn("evil", self.table.items[0])

    def test_rejects_invalid_input(self):
        bad = [
            {**GOOD, "question_id": "X1"},
            {**GOOD, "question_id": 12},
            {**GOOD, "domain": "nope"},
            {**GOOD, "selected": []},
            {**GOOD, "selected": [0, 0]},
            {**GOOD, "selected": [-1]},
            {**GOOD, "selected": [8]},
            {**GOOD, "selected": [True]},
            {**GOOD, "selected": "0"},
            {**GOOD, "correct": "true"},
            {k: v for k, v in GOOD.items() if k != "correct"},
        ]
        for body in bad:
            with self.subTest(body=body):
                self.assertEqual(call(body)[0], 400)
        self.assertEqual(self.table.items, [])  # 1件も保存されない

    def test_rejects_bad_body(self):
        self.assertEqual(call(raw="not json")[0], 400)
        self.assertEqual(call(raw="[1,2]")[0], 400)
        self.assertEqual(call(raw="x" * 3000)[0], 400)

    def test_wrong_method(self):
        self.assertEqual(call(method="GET")[0], 405)

    def test_secret_header(self):
        os.environ["ORIGIN_SECRET"] = "test-secret"
        self.assertEqual(call()[0], 403)
        self.assertEqual(call(headers={"x-origin-verify": "wrong"})[0], 403)
        self.assertEqual(call(headers={"x-origin-verify": "test-secret"})[0], 201)
        self.assertEqual(len(self.table.items), 1)  # 拒否された分は保存されない


if __name__ == "__main__":
    unittest.main()
