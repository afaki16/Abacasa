# Tanıtım sitesi (abacasa.app): statik dosyalar Caddy file-server ile.
FROM caddy:2.10-alpine
COPY . /srv
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":8080"]
