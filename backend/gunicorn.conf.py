"""Avoid Gunicorn 25.1.0's control-thread/fork startup hang on this service."""

# Render manages this single worker; the optional gunicornc interface is unused.
control_socket_disable = True
