import os
from contextlib import asynccontextmanager

import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class Contact(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(default="", max_length=32, pattern=r"^[+0-9 ().-]*$")
    email: EmailStr | None = None

    @model_validator(mode="after")
    def validate_details(self):
        if self.phone and sum(c.isdigit() for c in self.phone) < 3:
            raise ValueError("Teléfono inválido")
        if not self.phone and not self.email:
            raise ValueError("Añade un teléfono o correo")
        return self


@asynccontextmanager
async def lifespan(app):
    with psycopg.connect() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS contacts (
                id SERIAL PRIMARY KEY, name TEXT NOT NULL,
                phone TEXT NOT NULL, email TEXT
            )
        """)
        db.execute("ALTER TABLE contacts ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE")
    yield


app = FastAPI(title="Agenda", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[s.strip() for s in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.get("/api/contacts")
def contacts():
    with psycopg.connect(row_factory=dict_row) as db:
        return db.execute("SELECT * FROM contacts ORDER BY name, id").fetchall()


@app.post("/api/contacts", status_code=201)
def create(contact: Contact):
    with psycopg.connect(row_factory=dict_row) as db:
        return db.execute(
            "INSERT INTO contacts(name, phone, email) VALUES (%s,%s,%s) RETURNING *",
            (contact.name, contact.phone, contact.email),
        ).fetchone()


@app.patch("/api/contacts/{contact_id}/favorite")
def set_favorite(contact_id: int, favorite: bool):
    with psycopg.connect(row_factory=dict_row) as db:
        contact = db.execute(
            "UPDATE contacts SET favorite=%s WHERE id=%s RETURNING *",
            (favorite, contact_id),
        ).fetchone()
        if not contact:
            raise HTTPException(404, "Contacto inexistente")
        return contact


@app.delete("/api/contacts/{contact_id}", status_code=204)
def delete(contact_id: int):
    with psycopg.connect() as db:
        if not db.execute("DELETE FROM contacts WHERE id=%s", (contact_id,)).rowcount:
            raise HTTPException(404, "Contacto inexistente")
