"""Portable configuration checks, not a Linux Gunicorn boot test."""
import ast
from pathlib import Path
import runpy
import unittest


CONFIG = Path(__file__).parent / 'gunicorn.conf.py'


class GunicornConfigTests(unittest.TestCase):
    def test_unused_control_socket_disabled(self):
        values = runpy.run_path(str(CONFIG))
        self.assertIs(values['control_socket_disable'], True)
        self.assertEqual({key for key in values if not key.startswith('__')}, {'control_socket_disable'})

    def test_config_has_no_app_imports_or_side_effects(self):
        tree = ast.parse(CONFIG.read_text(encoding='utf-8'))
        statements = [node for node in tree.body
                      if not (isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant)
                              and isinstance(node.value.value, str))]
        self.assertEqual(len(statements), 1)
        self.assertIsInstance(statements[0], ast.Assign)
        self.assertEqual([node.id for node in statements[0].targets], ['control_socket_disable'])
        self.assertIs(ast.literal_eval(statements[0].value), True)


if __name__ == '__main__':
    unittest.main()
