FROM python:3.13-alpine

RUN pip install --no-cache-dir pipenv

WORKDIR /usr/src/app
COPY Pipfile Pipfile.lock ./
RUN pipenv install --system --deploy
COPY app.py init_db.py entrypoint.sh ./

RUN chown nobody .
USER nobody

EXPOSE 3000
ENTRYPOINT ["/usr/src/app/entrypoint.sh"]
